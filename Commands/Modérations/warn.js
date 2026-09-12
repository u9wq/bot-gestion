import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';
import { membreCible, utilisateurCible, refusSanction } from '#core/cibles.js';
import { prevenirMembre } from '../../Utils/sanction.js';
import { enregistrerSanction, journaliser } from '../../Utils/moderation.js';

export const command = {
	name: 'warn',
	helpname: 'warn <mention/id> <raison>',
	description: "Avertit un membre et l'inscrit dans son historique",
	help: "warn <mention/id> <raison>\nL'avertissement apparaît ensuite dans +sanction.",
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const raison = args.slice(1).join(' ');
		const utilisateur = await utilisateurCible(message, args[0]);

		if (!utilisateur || !raison) {
			return send(message.channel, notice(`Usage : \`${config.prefix}warn <mention/id> <raison>\``, config.color));
		}

		// Un avertissement peut viser quelqu'un qui a quitté le serveur ; la
		// hiérarchie ne se vérifie que s'il est encore membre.
		const membre = await membreCible(message, utilisateur.id);
		if (membre) {
			const refus = await refusSanction(message, membre, config);
			if (refus && !refus.startsWith('Mon rôle')) return send(message.channel, notice(refus, config.color));
		}

		await prevenirMembre(utilisateur, message.guild, 'warn', raison, config);
		await enregistrerSanction(message.guild.id, utilisateur.id, raison);

		send(message.channel, notice(`<@${utilisateur.id}> a été averti. Raison : ${raison}`, config.color), { allowedMentions: { parse: [] } });
		journaliser(message.guild, config, `<@${message.author.id}> a averti <@${utilisateur.id}> (${utilisateur.id}) · ${raison}`);
	},
};
