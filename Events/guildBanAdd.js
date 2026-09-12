import { AuditLogEvent, EmbedBuilder } from 'discord.js';
import sendLog from './sendlog.js';
import { resolveColor } from '#core/ui.js';
import { protections, executeurRecent, estProtege, sanctionner } from '#core/antiraid.js';

export default {
	name: 'guildBanAdd',
	async execute(ban, bot, config) {
		const { guild, user } = ban;
		const auteur = await executeurRecent(guild, AuditLogEvent.MemberBanAdd, { cible: user.id });

		const embed = new EmbedBuilder()
			.setColor(resolveColor(config?.color))
			.setDescription(`<@${user.id}> a été banni du serveur${auteur ? ` par <@${auteur.id}>` : ''}`)
			.setTimestamp();
		sendLog(guild, embed, 'modlog');

		// L'antiban existait en commande et dans +protect, mais aucun événement ne
		// le lisait : l'activer n'avait aucun effet.
		if (!auteur || !(await protections(guild.id)).antiban) return;
		if (await estProtege(guild, auteur.id, config)) return;

		await guild.members.unban(user.id, 'Antiban').catch(() => { });
		await sanctionner(guild, auteur.id, 'antiban', config, `a banni <@${user.id}>. Bannissement annulé.`);
	}
};
