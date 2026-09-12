import { AuditLogEvent } from 'discord.js';
import { protections, executeurRecent, estProtege, sanctionner } from '#core/antiraid.js';

export default {
	name: 'channelCreate',
	async execute(channel, bot, config) {
		if (!channel.guild) return;
		if (!(await protections(channel.guild.id)).antichannel) return;

		// Filtré sur ce salon précis : sinon la création d'un ticket par le bot
		// pouvait être attribuée à la dernière personne qui avait créé un salon.
		const auteur = await executeurRecent(channel.guild, AuditLogEvent.ChannelCreate, { cible: channel.id });
		if (!auteur || await estProtege(channel.guild, auteur.id, config)) return;

		await channel.delete('Antichannel').catch(() => { });
		await sanctionner(channel.guild, auteur.id, 'antichannel', config,
			`a créé le salon \`${channel.name}\`, supprimé aussitôt.`);
	},
};
