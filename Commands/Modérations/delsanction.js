import db from '#core/db.js';
import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';
import { utilisateurCible } from '#core/cibles.js';
import { journaliser } from '../../Utils/moderation.js';
import { listeSanctions } from './sanction.js';

export const command = {
	name: 'delsanction',
	helpname: 'delsanction <mention/id> <numéro>',
	description: "Retire une sanction de l'historique d'un membre",
	help: 'delsanction <mention/id> <numéro>\nLe numéro est celui affiché par +sanction.',
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const utilisateur = await utilisateurCible(message, args[0]);
		const numero = parseInt(args[1], 10);

		if (!utilisateur || !Number.isInteger(numero)) {
			return send(message.channel, notice(`Usage : \`${config.prefix}delsanction <mention/id> <numéro>\``, config.color));
		}

		const sanctions = await listeSanctions(message.guild.id, utilisateur.id);
		if (numero < 1 || numero > sanctions.length) {
			return send(message.channel, notice(
				sanctions.length ? `Numéro invalide : <@${utilisateur.id}> a ${sanctions.length} sanction(s).` : `<@${utilisateur.id}> n'a aucune sanction.`,
				config.color
			), { allowedMentions: { parse: [] } });
		}

		const cible = sanctions[numero - 1];

		// L'ancienne version renumérotait ensuite les identifiants de la table
		// (UPDATE … SET rowid). Ces identifiants sont partagés par tous les
		// membres : la renumérotation pouvait écraser les sanctions d'un autre.
		// Les numéros affichés sont des positions, rien à renuméroter.
		db.run('DELETE FROM sanctions WHERE id = ?', [cible.id], (err) => {
			if (err) return send(message.channel, notice("La sanction n'a pas pu être retirée.", config.color));

			send(message.channel, notice(`Sanction #${numero} de <@${utilisateur.id}> retirée : ${cible.raison}`, config.color), { allowedMentions: { parse: [] } });
			journaliser(message.guild, config, `<@${message.author.id}> a retiré la sanction #${numero} de <@${utilisateur.id}> (${utilisateur.id}) · ${cible.raison}`);
		});
	},
};
