import { AuditLogEvent } from 'discord.js';
import { executeurRecent } from '#core/antiraid.js';
import { journaliser } from '../Utils/moderation.js';

export default {
	name: 'guildBanRemove',
	async execute(ban, bot, config) {
		const auteur = await executeurRecent(ban.guild, AuditLogEvent.MemberBanRemove, { cible: ban.user.id });
		if (auteur?.id === ban.client.user.id) return;
		journaliser(ban.guild, config, `<@${ban.user.id}> a été débanni${auteur ? ` par <@${auteur.id}>` : ''}`);
	}
};
