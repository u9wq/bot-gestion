import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';
import { journaliser } from '../../Utils/moderation.js';
import { estTicket } from '../../Utils/ticket.js';

export const command = {
	name: 'rename',
	helpname: 'rename <nom>',
	description: 'Renomme le ticket',
	help: "rename <nom>\nÀ taper dans le ticket. Discord limite le renommage d'un salon à deux fois par tranche de dix minutes.",
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		if (!(await estTicket(message.channel.id))) {
			return send(message.channel, notice('Cette commande se tape dans un ticket.', config.color));
		}

		const nom = args.join(' ').trim();
		if (!nom) {
			return send(message.channel, notice(`Usage : \`${config.prefix}rename <nom>\``, config.color));
		}

		const ancien = message.channel.name;

		// setName attend en silence quand Discord limite le débit : on borne
		// l'attente pour prévenir au lieu de laisser la commande sans réponse.
		const renomme = await Promise.race([
			message.channel.setName(nom).then(() => true).catch(() => false),
			new Promise((resolve) => setTimeout(() => resolve(null), 5000))
		]);

		if (renomme === null) {
			return send(message.channel, notice('Discord limite le renommage : deux fois par tranche de dix minutes. Le nouveau nom sera appliqué dès que possible.', config.color));
		}
		if (!renomme) {
			return send(message.channel, notice("Le ticket n'a pas pu être renommé.", config.color));
		}

		send(message.channel, notice(`Ticket renommé : **${message.channel.name}**`, config.color));
		journaliser(message.guild, config, `<@${message.author.id}> a renommé le ticket ${ancien} en ${message.channel.name}`, 'ticketlog');
	},
};
