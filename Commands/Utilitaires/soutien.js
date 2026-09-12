import db from "#core/db.js";
import { denyIfNoPerm } from '#core/perms.js';
import { invaliderCacheSoutien } from '../../Events/presenceUpdate.js';
import { notice, send } from '#core/ui.js';

export const command = {
	name: 'soutien',
	helpname: 'soutien <clear/role> <texte>',
	description: "Permet de configurer le soutien",
	help: 'soutien <clear/role> <texte>',
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		if (args[0] && args[0].toLowerCase() === 'clear') {
			invaliderCacheSoutien(message.guild.id);
			db.run('DELETE FROM soutien WHERE guild = ?', [message.guild.id], (err) => {
				if (err) return send(message.channel, notice("Une erreur est survenue lors du clear.", config.color));
				return send(message.channel, notice("Le soutien est désactivé.", config.color));
			});
			return;
		}

		const text = args.slice(1).join(" ");
		let role = null;

		if (message.mentions.roles.size > 0) {
			role = message.mentions.roles.first();
		} else if (args[0] && message.guild.roles.cache.get(args[0])) {
			role = message.guild.roles.cache.get(args[0]);
		}

		db.run(
			`CREATE TABLE IF NOT EXISTS soutien (guild TEXT PRIMARY KEY, id TEXT, texte TEXT)`,
			[],
			(err) => {
				if (err) return send(message.channel, notice("Une erreur est survenue.", config.color));
				invaliderCacheSoutien(message.guild.id);
				db.run(
					`INSERT OR REPLACE INTO soutien (guild, id, texte) VALUES (?, ?, ?)`,
					[message.guild.id, role.id, text],
					(err) => {
						if (err) return send(message.channel, notice("Une erreur est survenue.", config.color));
						send(message.channel, notice(`Rôle soutien ${role} - Texte: ${text}`, config.color));
					}
				);
			}
		);
	},
}