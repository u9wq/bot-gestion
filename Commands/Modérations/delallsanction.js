import db from '#core/db.js';
import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';
import { utilisateurCible } from '#core/cibles.js';
import { journaliser } from '../../Utils/moderation.js';

export const command = {
	name: 'delallsanction',
	helpname: 'delallsanction <mention/id>',
	description: "Efface tout l'historique de sanctions d'un membre",
	help: 'delallsanction <mention/id>',
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const utilisateur = await utilisateurCible(message, args[0]);
		if (!utilisateur) {
			return send(message.channel, notice(`Usage : \`${config.prefix}delallsanction <mention/id>\``, config.color));
		}

		db.run('DELETE FROM sanctions WHERE userId = ? AND guild = ?', [utilisateur.id, message.guild.id], function (err) {
			if (err) return send(message.channel, notice("L'historique n'a pas pu être effacé.", config.color));
			if (this.changes === 0) {
				return send(message.channel, notice(`<@${utilisateur.id}> n'avait aucune sanction.`, config.color), { allowedMentions: { parse: [] } });
			}

			send(message.channel, notice(`${this.changes} sanction${this.changes > 1 ? 's' : ''} de <@${utilisateur.id}> effacée${this.changes > 1 ? 's' : ''}.`, config.color), { allowedMentions: { parse: [] } });
			journaliser(message.guild, config, `<@${message.author.id}> a effacé les ${this.changes} sanction(s) de <@${utilisateur.id}> (${utilisateur.id})`);
		});
	},
};
