import db from '#core/db.js';
import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';
import { archiverTicket } from '#core/transcript.js';
import { journaliser } from '../../Utils/moderation.js';
import { estTicket } from '../../Utils/ticket.js';

export const command = {
	name: 'close',
	helpname: 'close',
	description: 'Ferme le ticket et archive la conversation',
	help: "close\nÀ taper dans le ticket. La conversation est envoyée en fichier dans les logs ticket avant la suppression du salon.",
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		if (!(await estTicket(message.channel.id))) {
			return send(message.channel, notice("Ce salon n'est pas un ticket.", config.color));
		}

		await send(message.channel, notice('Fermeture du ticket, archivage de la conversation…', config.color));

		// Même archivage que le bouton : la conversation part dans les logs
		// avant que le salon ne disparaisse.
		const archive = await archiverTicket(message.channel, message.author, config);

		journaliser(message.guild, config, `<@${message.author.id}> a fermé le ticket ${message.channel.name}${archive.ok ? '' : ' · archivage impossible'}`, 'ticketlog');
		db.run('DELETE FROM ticketchannel WHERE channelId = ?', [message.channel.id]);
		await message.channel.delete(`Fermé par ${message.author.tag}`).catch(() => { });
	},
};
