import { ActivityType, AuditLogEvent, EmbedBuilder } from 'discord.js';
import { updateStats } from './updateStats.js';
import db from '#core/db.js';
import sendLog from './sendlog.js';
import { resolveColor } from '#core/ui.js';
import { protections, executeurRecent, estProtege, sanctionner } from '#core/antiraid.js';

export const inviteCache = new Map();

const lire = (sql, params) => new Promise((resolve) => {
	db.get(sql, params, (err, row) => resolve(err ? null : row));
});

export default {
	name: 'guildMemberAdd',
	async execute(member, bot, config) {
		const guild = member.guild;
		const p = await protections(guild.id);

		// Un bot ajouté par un owner ou un membre whitelisté est accepté : avant,
		// l'antibot expulsait tous les bots, y compris ceux du propriétaire.
		if (p.antibot && member.user.bot) {
			const auteur = await executeurRecent(guild, AuditLogEvent.BotAdd, { cible: member.id });
			if (!auteur || !(await estProtege(guild, auteur.id, config))) {
				await member.kick('Antibot').catch(() => { });
				if (auteur) await sanctionner(guild, auteur.id, 'antibot', config, `a ajouté le bot <@${member.id}>, expulsé aussitôt.`);
				return;
			}
		}

		if (p.antitoken && !member.user.bot) {
			const jours = p.antitokenjours || 7;
			if (Date.now() - member.user.createdTimestamp < jours * 86400000) {
				const expulse = await member.kick(`Compte de moins de ${jours} jours - Antitoken`).then(() => true).catch(() => false);

				const embed = new EmbedBuilder()
					.setTitle('Antitoken')
					.setDescription(`<@${member.id}> (${member.id}) : compte créé <t:${Math.floor(member.user.createdTimestamp / 1000)}:R>, minimum requis ${jours} jour(s).\n${expulse ? 'Expulsé.' : "Expulsion impossible : vérifie les permissions du bot."}`)
					.setColor(resolveColor(config?.color))
					.setTimestamp();
				sendLog(guild, embed, 'raidlog');

				// Un compte expulsé ne doit recevoir ni rôle automatique ni message
				// de bienvenue.
				if (expulse) return;
			}
		}

		const ghostping = await lire('SELECT channels FROM ghostping WHERE guild = ?', [guild.id]);
		for (const id of ghostping?.channels?.split(',').filter(Boolean) ?? []) {
			const salon = guild.channels.cache.get(id);
			if (!salon?.isTextBased()) continue;
			const msg = await salon.send(`<@${member.id}>`).catch(() => null);
			// Suppression voulue : le ghostping sert à notifier sans laisser de trace.
			if (msg) setTimeout(() => msg.delete().catch(() => { }), 1500);
		}

		const soutien = await lire('SELECT id, texte FROM soutien WHERE guild = ?', [guild.id]);
		if (soutien?.texte) {
			const statut = member.presence?.activities?.find((a) => a.type === ActivityType.Custom)?.state;
			if (statut?.toLowerCase().includes(soutien.texte.toLowerCase())) {
				await member.roles.add(soutien.id, 'Soutien').catch(() => { });
			}
		}

		const autorole = await lire('SELECT roleId FROM autorole WHERE guildId = ?', [guild.id]);
		if (autorole && !member.user.bot) {
			await member.roles.add(autorole.roleId, 'Rôle automatique').catch(() => { });
		}

		const bienvenue = await lire('SELECT channel, message FROM joinsettings WHERE guildId = ?', [guild.id]);
		if (bienvenue?.message && bienvenue.channel !== 'off') {
			const salon = guild.channels.cache.get(bienvenue.channel);
			const texte = bienvenue.message
				.replace(/{user}/g, `<@${member.id}>`)
				.replace(/{user.name}/g, member.user.username)
				.replace(/{user.tag}/g, member.user.tag)
				.replace(/{user.id}/g, member.id)
				.replace(/{guild}/g, guild.name)
				.replace(/{guild.memberCount}/g, String(guild.memberCount));
			await salon?.send({ content: texte, allowedMentions: { users: [member.id] } }).catch(() => { });
		}

		// Suivi des invitations pour les giveaways (une invitation créée par un bot ne compte pas)
		try {
			const invitations = await guild.invites.fetch();
			const avant = inviteCache.get(guild.id) || new Map();
			const utilisee = invitations.find((i) => (avant.get(i.code) ?? 0) < i.uses);
			inviteCache.set(guild.id, new Map(invitations.map((i) => [i.code, i.uses])));

			if (utilisee?.inviter && !utilisee.inviter.bot && !member.user.bot) {
				db.run(
					`INSERT INTO giveaway_invites (guildId, userId, invites) VALUES (?, ?, 1)
					ON CONFLICT(guildId, userId) DO UPDATE SET invites = invites + 1`,
					[guild.id, utilisee.inviter.id]
				);
			}
		} catch { }

		updateStats(guild);
	}
};
