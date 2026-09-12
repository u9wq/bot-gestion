import { AuditLogEvent } from 'discord.js';
import { protections, executeurRecent, estProtege, sanctionner } from '#core/antiraid.js';

export default {
	name: 'webhooksUpdate',
	async execute(channel, bot, config) {
		if (!channel.guild) return;

		// L'ancienne version ne lisait jamais cet interrupteur : tout créateur de
		// webhook était dérank, protection activée ou non.
		if (!(await protections(channel.guild.id)).antiwebhook) return;

		const creation = await executeurRecent(channel.guild, AuditLogEvent.WebhookCreate);
		const auteur = creation || await executeurRecent(channel.guild, AuditLogEvent.WebhookDelete);
		if (!auteur || await estProtege(channel.guild, auteur.id, config)) return;

		// On supprime les webhooks créés par l'auteur : c'est eux qui servent à
		// spammer, la sanction seule ne les arrête pas.
		if (creation) {
			const webhooks = await channel.fetchWebhooks().catch(() => null);
			for (const hook of webhooks?.values() ?? []) {
				if (hook.owner?.id === auteur.id) await hook.delete('Antiwebhook').catch(() => { });
			}
		}

		await sanctionner(channel.guild, auteur.id, 'antiwebhook', config,
			`a ${creation ? 'créé' : 'supprimé'} un webhook dans <#${channel.id}>.`);
	},
};
