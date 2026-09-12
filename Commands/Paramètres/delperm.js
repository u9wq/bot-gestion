import db from '#core/db.js';
import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';
import { roleCible } from '#core/cibles.js';

export const command = {
	name: 'delperm',
	helpname: 'delperm <niveau> <@rôle/id>',
	description: "Retire un niveau de permission à un rôle",
	help: 'delperm <niveau 1-12> <@rôle/id>',
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const niveau = parseInt(args[0], 10);
		const role = roleCible(message, args[1]);

		if (!Number.isInteger(niveau) || niveau < 1 || niveau > 12 || !role) {
			return send(message.channel, notice(`Usage : \`${config.prefix}delperm <niveau 1-12> <@rôle/id>\``, config.color));
		}

		db.run('DELETE FROM permissions WHERE perm = ? AND id = ? AND guild = ?', [niveau, role.id, message.guild.id], function (err) {
			if (err) return send(message.channel, notice("Le niveau n'a pas pu être retiré.", config.color));
			send(message.channel, notice(
				this.changes === 0 ? `${role} n'avait pas le niveau ${niveau}.` : `${role} n'a plus le niveau ${niveau}.`,
				config.color
			), { allowedMentions: { parse: [] } });
		});
	},
};
