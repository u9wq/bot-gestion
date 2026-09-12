import db from '#core/db.js';
import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';
import { roleCible } from '#core/cibles.js';

export const command = {
	name: 'setperm',
	helpname: 'setperm <niveau> <@rôle/id>',
	description: 'Donne un niveau de permission à un rôle',
	help: "setperm <niveau 1-12> <@rôle/id>\nExemple : setperm 1 @Modérateur\nPuis rattache des commandes au niveau avec +setcommand. Un rôle peut avoir plusieurs niveaux.",
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const niveau = parseInt(args[0], 10);
		const role = roleCible(message, args[1]);

		if (!Number.isInteger(niveau) || niveau < 1 || niveau > 12 || !role) {
			return send(message.channel, notice(`Usage : \`${config.prefix}setperm <niveau 1-12> <@rôle/id>\`\nExemple : \`${config.prefix}setperm 1 @Modérateur\``, config.color));
		}

		// L'ancienne vérification cherchait le rôle sans le niveau : un rôle qui
		// avait déjà le niveau 1 ne pouvait plus recevoir le niveau 2, avec le
		// message trompeur « déjà ce niveau ».
		db.run('INSERT OR IGNORE INTO permissions (perm, id, guild) VALUES (?, ?, ?)', [niveau, role.id, message.guild.id], function (err) {
			if (err) return send(message.channel, notice("Le niveau n'a pas pu être enregistré.", config.color));
			send(message.channel, notice(
				this.changes === 0
					? `${role} a déjà le niveau ${niveau}.`
					: `${role} a maintenant le niveau ${niveau}.\n-# Commandes de ce niveau : \`${config.prefix}perms\` · en ajouter : \`${config.prefix}setcommand ${niveau} <commandes>\``,
				config.color
			), { allowedMentions: { parse: [] } });
		});
	},
};
