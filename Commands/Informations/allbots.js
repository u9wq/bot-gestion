import { EmbedBuilder } from 'discord.js';
import config from '#core/config.js';
import { denyIfNoPerm } from '#core/perms.js';
import { footerEmbed, notice, send } from '#core/ui.js';

export const command = {
	name: 'allbots',
	helpname: 'allbots',
	description: "Permet de voir la liste des bots",
	help: 'allbots',
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const piedDePage = await footerEmbed(message.guild, config);

		const bots = message.guild.members.cache.filter(member => member.user.bot);

		if (bots.size === 0) {
			return send(message.channel, notice("Aucun bot sur le serveur.", config.color));
		}

		const embed = new EmbedBuilder()
			.setTitle('Liste des Bots')
			.setDescription(bots.map(bot => `<@${bot.user.id}> - ${bot.user.id}`).join('\n'))
			.setColor(config.color)
			.setFooter(piedDePage);

		return message.reply({ embeds: [embed], allowedMentions: { repliedUser: false } });
	},
};