import db from '#core/db.js';
import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';
import { lireNiveauxEtCommandes } from './setcommand.js';

export const command = {
	name: 'delcommand',
	helpname: 'delcommand <niveau> <commandes>',
	aliases: ['delcmd', 'delcommande'],
	description: "Détache des commandes d'un niveau de permission",
	help: 'delcommand <niveau> <commandes>\nExemple : delcommand 1 ban,kick',
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const { niveaux, commandes, inconnues } = lireNiveauxEtCommandes(bot, args);

		if (niveaux.length === 0 || commandes.length === 0) {
			return send(message.channel, notice(
				(inconnues.length ? `Commande(s) inconnue(s) : ${inconnues.map((c) => `\`${c}\``).join(', ')}\n` : '') +
				`Usage : \`${config.prefix}delcommand <niveau> <commandes>\``,
				config.color
			));
		}

		let retirees = 0;
		await Promise.all(niveaux.flatMap((niveau) => commandes.map((nom) => new Promise((resolve) => {
			db.run('DELETE FROM cmdperm WHERE perm = ? AND command = ? AND guild = ?', [niveau, nom, message.guild.id], function () {
				retirees += this?.changes || 0;
				resolve();
			});
		}))));

		return send(message.channel, notice(
			retirees
				? `${commandes.map((c) => `\`${c}\``).join(', ')} détachée${commandes.length > 1 ? 's' : ''} du niveau ${niveaux.join(', ')}.`
				: `Aucune de ces commandes n'était rattachée au niveau ${niveaux.join(', ')}.`,
			config.color
		));
	},
};
