import config from '#core/config.js';
import db from '#core/db.js';
import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';


export const command = {
	name: 'delperm',
	helpname: 'delperm [perms] [role]',
	description: "Permet de retirer un rôle d'une permission",
	help: 'delperm [perms] [role]',
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;



		if (!args[0] || !args[1]) {
			return send(message.channel, notice('Usage : `' + config.prefix + 'delperm [perms] [role]`', config.color));
		}

		const permLevel = parseInt(args[0], 10);
		if (isNaN(permLevel) || permLevel < 1 || permLevel > 12) {
			return send(message.channel, notice('Le niveau doit être un nombre entre 1 et 12.', config.color));
		}

		const role = message.guild.roles.cache.get(args[1].replace(/[<@&>]/g, ''));
		if (!role) {
			return send(message.channel, notice('Rôle invalide ou introuvable.', config.color));
		}

		db.get('SELECT * FROM permissions WHERE perm = ? AND id = ? AND guild = ?',
			[permLevel, role.id, message.guild.id],
			(err, row) => {
				if (err) {
					return send(message.channel, notice("Erreur lors de l'accès à la base.", config.color));
				}

				if (!row) {
					return send(message.channel, notice("Ce rôle n'a pas ce niveau de permission.", config.color));
				}

				db.run('DELETE FROM permissions WHERE perm = ? AND id = ? AND guild = ?',
					[permLevel, role.id, message.guild.id],
					(err) => {
						if (err) {
							return send(message.channel, notice("Erreur lors de l'accès à la base.", config.color));
						}
						send(message.channel, notice(`Le rôle \`${role.name}\` a été retiré de la permission \`${permLevel}\``, config.color));
					}
				);
			}
		);
	},
}