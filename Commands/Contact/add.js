import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';
import { utilisateurCible } from '#core/cibles.js';
import { journaliser } from '../../Utils/moderation.js';
import { estTicket } from '../../Utils/ticket.js';

export const command = {
	name: 'add',
	helpname: 'add <mention/id>',
	description: 'Ajoute une personne au ticket',
	help: 'add <mention/id>\nÀ taper dans le ticket.',
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		// Sans ce contrôle, +add modifiait les permissions de n'importe quel salon.
		if (!(await estTicket(message.channel.id))) {
			return send(message.channel, notice('Cette commande se tape dans un ticket.', config.color));
		}

		const utilisateur = await utilisateurCible(message, args[0]);
		if (!utilisateur) {
			return send(message.channel, notice(`Usage : \`${config.prefix}add <mention/id>\``, config.color));
		}

		try {
			await message.channel.permissionOverwrites.edit(utilisateur.id, { ViewChannel: true, SendMessages: true, ReadMessageHistory: true });
		} catch (error) {
			return send(message.channel, notice(`Ajout impossible : ${error.message}`, config.color));
		}

		send(message.channel, notice(`<@${utilisateur.id}> a été ajouté au ticket.`, config.color));
		journaliser(message.guild, config, `<@${message.author.id}> a ajouté <@${utilisateur.id}> au ticket ${message.channel.name}`, 'ticketlog');
	},
};
