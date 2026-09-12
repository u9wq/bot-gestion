import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';
import { utilisateurCible } from '#core/cibles.js';
import { journaliser } from '../../Utils/moderation.js';
import { estTicket } from '../../Utils/ticket.js';

export const command = {
	name: 'remove',
	helpname: 'remove <mention/id>',
	description: 'Retire une personne du ticket',
	help: 'remove <mention/id>\nÀ taper dans le ticket.',
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		if (!(await estTicket(message.channel.id))) {
			return send(message.channel, notice('Cette commande se tape dans un ticket.', config.color));
		}

		const utilisateur = await utilisateurCible(message, args[0]);
		if (!utilisateur) {
			return send(message.channel, notice(`Usage : \`${config.prefix}remove <mention/id>\``, config.color));
		}

		try {
			await message.channel.permissionOverwrites.edit(utilisateur.id, { ViewChannel: false });
		} catch (error) {
			return send(message.channel, notice(`Retrait impossible : ${error.message}`, config.color));
		}

		send(message.channel, notice(`<@${utilisateur.id}> a été retiré du ticket.`, config.color), { allowedMentions: { parse: [] } });
		journaliser(message.guild, config, `<@${message.author.id}> a retiré <@${utilisateur.id}> du ticket ${message.channel.name}`, 'ticketlog');
	},
};
