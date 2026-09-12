import { ChannelType, PermissionsBitField } from 'discord.js';
import db from '#core/db.js';
import { journaliser } from '../Utils/moderation.js';

const lire = (sql, params) => new Promise((resolve) => db.get(sql, params, (err, row) => resolve(err ? null : row)));

export default {
	name: 'voiceStateUpdate',
	async execute(oldState, newState, bot, config) {
		const guild = newState.guild;
		const membre = newState.member ?? oldState.member;
		if (!membre) return;

		// Les logs vocaux vivaient à l'intérieur du traitement des vocaux
		// temporaires : sans vocal temporaire configuré, aucun log n'était
		// envoyé. Et une connexion n'était jamais journalisée, la fonction
		// sortant dès que l'ancien salon était vide.
		journaliserVocal(oldState, newState, membre, config);

		await vocauxTemporaires(oldState, newState, membre, guild);
	}
};

function journaliserVocal(oldState, newState, membre, config) {
	const guild = newState.guild;
	const qui = `<@${membre.id}>`;

	if (oldState.channelId !== newState.channelId) {
		if (!oldState.channelId) journaliser(guild, config, `${qui} s'est connecté à <#${newState.channelId}>`, 'voicelog');
		else if (!newState.channelId) journaliser(guild, config, `${qui} s'est déconnecté de <#${oldState.channelId}>`, 'voicelog');
		else journaliser(guild, config, `${qui} est passé de <#${oldState.channelId}> à <#${newState.channelId}>`, 'voicelog');
		return;
	}

	// Seuls les mutes imposés par le staff sont journalisés : un membre qui
	// coupe son propre micro inondait le salon de logs.
	if (oldState.serverMute !== newState.serverMute) {
		journaliser(guild, config, `${qui} a été ${newState.serverMute ? 'rendu muet' : 'démuté'} dans <#${newState.channelId}>`, 'voicelog');
	}
	if (oldState.serverDeaf !== newState.serverDeaf) {
		journaliser(guild, config, `${qui} a été ${newState.serverDeaf ? 'rendu sourd' : 'réentendu'} dans <#${newState.channelId}>`, 'voicelog');
	}
}

async function vocauxTemporaires(oldState, newState, membre, guild) {
	const reglage = await lire('SELECT channel, category FROM tempvoc WHERE guildId = ?', [guild.id]);

	if (reglage && newState.channelId === reglage.channel && oldState.channelId !== reglage.channel) {
		const salon = await guild.channels.create({
			name: `Vocal de ${membre.displayName}`.slice(0, 100),
			type: ChannelType.GuildVoice,
			parent: reglage.category,
			reason: 'Vocal temporaire',
			permissionOverwrites: [{
				id: membre.id,
				allow: [PermissionsBitField.Flags.ManageChannels, PermissionsBitField.Flags.MoveMembers, PermissionsBitField.Flags.MuteMembers, PermissionsBitField.Flags.Connect, PermissionsBitField.Flags.Speak]
			}]
		}).catch(() => null);

		if (salon) {
			db.run('INSERT INTO tempvoc_channels (channelId, guildId) VALUES (?, ?)', [salon.id, guild.id]);
			await membre.voice.setChannel(salon).catch(() => salon.delete().catch(() => { }));
		}
	}

	if (!oldState.channelId || oldState.channelId === newState.channelId) return;

	const temporaire = await lire('SELECT channelId FROM tempvoc_channels WHERE channelId = ?', [oldState.channelId]);
	const ancien = guild.channels.cache.get(oldState.channelId);
	if (temporaire && ancien && ancien.members.size === 0) {
		await ancien.delete('Vocal temporaire vide').catch(() => { });
		db.run('DELETE FROM tempvoc_channels WHERE channelId = ?', [oldState.channelId]);
	}
}

/** Au démarrage : supprime les vocaux temporaires restés vides pendant l'arrêt du bot. */
export async function nettoyerVocauxTemporaires(client) {
	db.all('SELECT channelId, guildId FROM tempvoc_channels', [], async (err, rows) => {
		for (const row of rows || []) {
			const salon = client.guilds.cache.get(row.guildId)?.channels.cache.get(row.channelId);
			if (salon && salon.members.size > 0) continue;
			if (salon) await salon.delete('Vocal temporaire vide').catch(() => { });
			db.run('DELETE FROM tempvoc_channels WHERE channelId = ?', [row.channelId]);
		}
	});
}
