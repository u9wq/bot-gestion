import { ChannelType, PermissionFlagsBits } from 'discord.js';
import db from '#core/db.js';
import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';
import { updateStats } from '../../Events/updateStats.js';

export const command = {
	name: 'setupstats',
	helpname: 'setupstats',
	description: 'Crée des salons qui affichent le nombre de membres, de connectés et de personnes en vocal',
	help: "setupstats\nLes compteurs se mettent à jour toutes les dix minutes au plus, limite imposée par Discord au renommage des salons. Supprimer : +deletestats.",
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const guild = message.guild;

		const existant = await new Promise((resolve) => db.get('SELECT * FROM stats WHERE guildId = ?', [guild.id], (err, row) => resolve(row)));
		if (existant && guild.channels.cache.has(existant.categoryId)) {
			return send(message.channel, notice(`Les salons de statistiques existent déjà. Pour les recréer : \`${config.prefix}deletestats\` puis \`${config.prefix}setupstats\`.`, config.color));
		}

		const permissions = [{
			id: guild.roles.everyone.id,
			allow: [PermissionFlagsBits.ViewChannel],
			deny: [PermissionFlagsBits.Connect]
		}];

		try {
			const categorie = await guild.channels.create({ name: '📊 Statistiques', type: ChannelType.GuildCategory, position: 0 });
			const creer = (nom) => guild.channels.create({ name: nom, type: ChannelType.GuildVoice, parent: categorie.id, permissionOverwrites: permissions });

			const membres = await creer(`👥・Membres : ${guild.memberCount}`);
			const enLigne = await creer('🌐・En ligne : …');
			const vocal = await creer('🔉・En vocal : …');

			await new Promise((resolve) => db.run(
				'INSERT OR REPLACE INTO stats (guildId, categoryId, memberCh, onlineCh, vocalCh) VALUES (?, ?, ?, ?, ?)',
				[guild.id, categorie.id, membres.id, enLigne.id, vocal.id], resolve
			));

			// Premier calcul immédiat plutôt que d'attendre le prochain passage.
			await updateStats(guild, { force: true });

			// L'ancienne version éditait un panneau avec du texte brut, ce que
			// Discord refuse : la confirmation ne s'affichait jamais.
			return send(message.channel, notice(`Salons de statistiques créés dans **${categorie.name}**.`, config.color));
		} catch (error) {
			return send(message.channel, notice(`Création impossible : ${error.message}`, config.color));
		}
	},
};
