import db from "#core/db.js";
import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';
import { utilisateurCible } from '#core/cibles.js';

export const command = {
	name: 'unwhitelist',
	helpname: 'unwhitelist <mention/id>',
	aliases: ['unwl'],
	description: 'Permet de retirer un utilisateur de la whitelist',
	help: 'unwhitelist <mention/id>',
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;


		const user = await utilisateurCible(message, args[0]);
		if (!user) {
			return send(message.channel, notice('Usage : `' + config.prefix + 'unwhitelist <mention/id>`', config.color));
		}

		db.run(`DELETE FROM whitelist WHERE id = ?`, [user.id], function (err) {
			if (err) {
				return send(message.channel, notice("Erreur lors de l'accès à la base.", config.color));
			}

			if (this.changes === 0) {
				return send(message.channel, notice(`<@${user.id}> n'était pas dans la whitelist`, config.color));
			}

			send(message.channel, notice(`<@${user.id}> a été retiré de la whitelist`, config.color));
		});
	},
}