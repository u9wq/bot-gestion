import { AuditLogEvent } from 'discord.js';
import { journaliser } from '../Utils/moderation.js';
import { protections, executeurRecent, estProtege, sanctionner } from '#core/antiraid.js';

export default {
	name: 'guildBanAdd',
	async execute(ban, bot, config) {
		const { guild, user } = ban;
		const auteur = await executeurRecent(guild, AuditLogEvent.MemberBanAdd, { cible: user.id });

		// Les bannissements faits par +ban sont déjà journalisés par la commande.
		if (auteur?.id === guild.client.user.id) return;

		journaliser(guild, config, `<@${user.id}> a été banni${auteur ? ` par <@${auteur.id}>` : ''}`);

		// L'antiban existait en commande et dans +protect, mais aucun événement ne
		// le lisait : l'activer n'avait aucun effet.
		if (!auteur || !(await protections(guild.id)).antiban) return;
		if (await estProtege(guild, auteur.id, config)) return;

		await guild.members.unban(user.id, 'Antiban').catch(() => { });
		await sanctionner(guild, auteur.id, 'antiban', config, `a banni <@${user.id}>. Bannissement annulé.`);
	}
};
