import db from "#core/db.js";
import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';
import { utilisateurCible } from '#core/cibles.js';

export const command = {
	name: 'unowner',
	helpname: 'unowner <mention/id>',
	description: 'Permet de retirer un utilisateur de la liste des owners',
	help: 'unowner [mention/id]',
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;


		const user = await utilisateurCible(message, args[0]);
		if (!user) {
			return send(message.channel, notice('Usage : `' + config.prefix + 'unowner <mention/id>`', config.color));
		}

		if (config.owners?.includes(user.id)) {
			return send(message.channel, notice(`<@${user.id}> est owner dans config.json : il ne peut pas être retiré en jeu.`, config.color));
		}

		db.run(`DELETE FROM owner WHERE id = ?`, [user.id], function (err) {
			if (err) {
				return send(message.channel, notice("Erreur lors de l'accès à la base.", config.color));
			}

			if (this.changes === 0) {
				return send(message.channel, notice(`<@${user.id}> n'était pas dans la liste des owners`, config.color));
			}

			send(message.channel, notice(`<@${user.id}> a été retiré de la liste des owners`, config.color));
		});
	},
}