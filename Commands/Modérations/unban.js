import * as Discord from "discord.js";
import { EmbedBuilder } from "discord.js";
import config from '#core/config.js';
import sendLog from "../../Events/sendlog.js";
import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';

export const command = {
	name: 'unban',
	helpname: 'unban <id>',
	description: "Permet de unban",
	help: 'unban <id>',
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const userId = args[0];
		if (!userId) {
			return send(message.channel, notice("Veuillez fournir l'ID de l'utilisateurs.", config.color));
		}

		try {
			await message.guild.members.unban(userId);
			send(message.channel, notice(`<@${userId}> a été unban.`, config.color));
			const embed = new Discord.EmbedBuilder()
				.setColor(config.color)
				.setDescription(`<@${message.author.id}> a débanni <@${userId}> (${userId})`)
				.setTimestamp();

			sendLog(message.guild, embed, 'modlog');
		} catch (error) {
			console.error('Erreur lors du débannissement :', error);
			return send(message.channel, notice("L'utilisateur n'est pas banni.", config.color));
		}
	},
}