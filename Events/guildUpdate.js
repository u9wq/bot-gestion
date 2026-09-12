import { AuditLogEvent } from 'discord.js';
import { protections, executeurRecent, estProtege, sanctionner } from '#core/antiraid.js';

/**
 * Clés du journal d'audit qui correspondent à une vraie modification des
 * paramètres. guildUpdate se déclenche aussi pour un boost ou un changement de
 * nombre de membres : ces cas n'ont pas d'entrée d'audit récente, et ne doivent
 * rien sanctionner.
 */
export default {
	name: 'guildUpdate',
	async execute(oldGuild, newGuild, bot, config) {
		const p = await protections(newGuild.id);
		if (!p.antivanity && !p.antiupdate) return;

		const vanityChange = oldGuild.vanityURLCode !== newGuild.vanityURLCode;

		if (vanityChange && p.antivanity) {
			const auteur = await executeurRecent(newGuild, AuditLogEvent.GuildUpdate, {
				filtre: (e) => e.changes.some((c) => c.key === 'vanity_url_code')
			});
			if (!auteur || await estProtege(newGuild, auteur.id, config)) return;

			let detail = `a modifié l'URL personnalisée (\`${oldGuild.vanityURLCode || 'aucune'}\` → \`${newGuild.vanityURLCode || 'aucune'}\`).`;
			if (oldGuild.vanityURLCode) {
				const restauree = await newGuild.editVanityURL(oldGuild.vanityURLCode).then(() => true).catch(() => false);
				detail += restauree ? ' Ancienne URL restaurée.' : " L'ancienne URL n'a pas pu être restaurée.";
			}

			return sanctionner(newGuild, auteur.id, 'antivanity', config, detail);
		}

		if (!vanityChange && p.antiupdate) {
			const auteur = await executeurRecent(newGuild, AuditLogEvent.GuildUpdate);
			if (!auteur || await estProtege(newGuild, auteur.id, config)) return;

			return sanctionner(newGuild, auteur.id, 'antiupdate', config, 'a modifié les paramètres du serveur.');
		}
	},
};
