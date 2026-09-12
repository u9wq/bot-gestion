import { EmbedBuilder } from 'discord.js';
import config from '#core/config.js';
import * as Discord from "discord.js";
import { denyIfNoPerm } from '#core/perms.js';
import { footerEmbed } from '#core/ui.js';

export const command = {
	name: 'ping',
	helpname: 'ping',
	description: "Permet d'afficher la latence du bot",
	help: 'ping',
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const piedDePage = await footerEmbed(message.guild, config);

		const botLatency = Date.now() - message.createdTimestamp;
		const apiLatency = bot.ws.ping;

		const embed = new Discord.EmbedBuilder()
			.setDescription(`Latence: \`${botLatency}\` ms\nDiscord API: \`${apiLatency}\` ms\n-# Une faible latence = exécution rapide des commandes`)
			.setFooter(piedDePage)
			.setColor(config.color);

		return message.reply({ embeds: [embed], allowedMentions: { repliedUser: false } });
	},
};