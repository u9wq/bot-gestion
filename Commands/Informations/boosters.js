import { EmbedBuilder } from 'discord.js';
import config from '#core/config.js';
import { denyIfNoPerm } from '#core/perms.js';
import { footerEmbed, notice, send } from '#core/ui.js';

export const command = {
	name: 'boosters',
	helpname: 'boosters',
	description: "Permet de voir la liste des boosters",
	help: 'boosters',
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const piedDePage = await footerEmbed(message.guild, config);

		const boosters = message.guild.members.cache.filter(member => member.premiumSince);

		if (boosters.size === 0) {
			return send(message.channel, notice("Aucun booster sur le serveur.", config.color));
		}

		const embed = new EmbedBuilder()
			.setTitle('Liste des Boosters')
			.setDescription(boosters.map(booster => `<@${booster.user.id}> - ${booster.user.id}`).join('\n'))
			.setColor(config.color)
			.setFooter(piedDePage);

		return message.reply({ embeds: [embed], allowedMentions: { repliedUser: false } });
	},
}