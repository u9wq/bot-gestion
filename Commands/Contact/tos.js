import { EmbedBuilder } from 'discord.js';
import db from '#core/db.js';
import { denyIfNoPerm } from '#core/perms.js';
import { lireTos } from '#core/tos.js';
import { notice, send } from '#core/ui.js';

export const command = {
	name: 'tos',
	helpname: 'tos',
	description: 'Envoie les conditions de service dans un ticket',
	help: "tos\nLe texte se modifie avec +settos, il n'est pas figé dans le code.",
	run: async (bot, message, args, config) => {

		if (await denyIfNoPerm(message, command.name, config)) return;

		const isTicket = await new Promise(resolve => {
			db.get('SELECT channelId FROM ticketchannel WHERE channelId = ?', [message.channel.id], (err, row) => resolve(!!row));
		});

		if (!isTicket) {
			return send(message.channel, notice('Cette commande ne peut être utilisée que dans un ticket.', config.color))
				.then(m => setTimeout(() => m.delete().catch(() => { }), 3000));
		}

		if (message.guild.members.me.permissionsIn(message.channel).has('ManageMessages')) {
			message.delete().catch(() => { });
		}

		const { titre, texte } = await lireTos(message.guild.id);

		const embed = new EmbedBuilder()
			.setTitle(titre)
			.setColor(config.color)
			.setDescription(texte);

		message.channel.send({ embeds: [embed] });
	},
};
