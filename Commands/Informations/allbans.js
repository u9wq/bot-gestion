import { EmbedBuilder } from 'discord.js';
import config from '#core/config.js';
import { denyIfNoPerm } from '#core/perms.js';
import { footerEmbed, notice, send } from '#core/ui.js';

export const command = {
	name: 'allbans',
	helpname: 'allbans',
	description: "Permet de voir la liste des membres bannis",
	help: 'allbans',
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const piedDePage = await footerEmbed(message.guild, config);

		const bans = await message.guild.bans.fetch();

		if (bans.size === 0) {
			return send(message.channel, notice("Aucune personne a été banni sur le serveur.", config.color));
		}

		const embed = new EmbedBuilder()
			.setTitle('Liste des bannissements')
			.setDescription(bans.map(ban => `<@${ban.user.id}> - ${ban.user.tag}`).join('\n'))
			.setColor(config.color)
			.setFooter(piedDePage);

		return message.reply({ embeds: [embed], allowedMentions: { repliedUser: false } });
	},
}