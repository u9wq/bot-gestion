import db from "#core/db.js";
import config from '#core/config.js';
import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';

export const command = {
	name: 'piconly',
	helpname: 'piconly <#salon>',
	description: "Permet de définir un salon pour le piconly.",
	help: 'piconly <#salon>',
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const channel = message.mentions.channels.first();
		if (!channel) {
			return send(message.channel, notice("Veuillez mentionner un salon valide.", config.color));
		}

		db.run(`INSERT OR REPLACE INTO piconly_channels (guild, channel_id) VALUES (?, ?)`, [message.guild.id, channel.id], (err) => {
			if (err) {
				console.error('Erreur lors de la sauvegarde du salon piconly :', err);
				return send(message.channel, notice("Une erreur est survenue", config.color));
			}

			send(message.channel, notice(`Le salon <#${channel.id}> est configuré pour le piconly.`, config.color));
		});
	},
}