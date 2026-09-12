import db from "#core/db.js";
import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';

export const command = {
	name: 'setperm',
	helpname: 'setperm [perms] [role]',
	description: "Permet d'ajouter une permission à un rôle",
	help: 'setperm [perms] [role]',
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;


		if (!args[0] || !args[1]) {
			return send(message.channel, notice('Usage : `' + config.prefix + 'setperm [perms] [role]`', config.color));
		}

		const permLevel = parseInt(args[0], 10);
		if (isNaN(permLevel) || permLevel < 1 || permLevel > 12) {
			return send(message.channel, notice('Le niveau doit être un nombre entre 1 et 12.', config.color));
		}

		const role = message.guild.roles.cache.get(args[1].replace(/[<@&>]/g, ''));
		if (!role) {
			return send(message.channel, notice('Rôle invalide ou introuvable.', config.color));
		}

		db.get('SELECT * FROM permissions WHERE id = ? AND guild = ?', [role.id, message.guild.id], (err, row) => {
			if (err) {
				console.error("Erreur lors de la vérification des permissions dans la base de données :", err);
				return;
			}

			if (row) {
				return send(message.channel, notice('Ce rôle a déjà ce niveau de permission.', config.color));
			}

			db.run(`INSERT INTO permissions (perm, id, guild) VALUES (?, ?, ?)`,
				[permLevel, role.id, message.guild.id],
				(err) => {
					if (err) {
						console.error("Erreur lors de l'ajout du rôle dans la base de données :", err);
						return;
					}
					send(message.channel, notice(`Le rôle \`${role.name}\` est maintenant lié à la permission \`${permLevel}\`.`, config.color));
				}
			);
		});
	},
}