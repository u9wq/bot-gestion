import { EmbedBuilder, ButtonBuilder, ButtonStyle, ActionRowBuilder } from 'discord.js';
import config from '#core/config.js';
import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';
import { utilisateurCible } from '#core/cibles.js';

export const command = {
	name: 'banner',
	helpname: 'banner [mention/id]',
	description: "Permet d'afficher la bannière d'une personne",
	help: 'banner [mention/id]',
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;


		const user = args[0] ? await utilisateurCible(message, args[0]) : message.author;

		if (!user) {
			return send(message.channel, notice(`Usage : \`${config.prefix}banner [mention/id]\``, config.color));
		}

		const fetched = await bot.users.fetch(user.id, { force: true }).catch(() => user);
		const bannerURL = fetched.bannerURL({ dynamic: true, size: 1024 });

		if (bannerURL) {
			const embed = new EmbedBuilder()
				.setTitle(`${user.username}`)
				.setImage(bannerURL)
				.setColor(config.color);

			const downloadButton = new ButtonBuilder()
				.setLabel("Télécharger")
				.setStyle(ButtonStyle.Link)
				.setURL(bannerURL);

			const actionRow = new ActionRowBuilder().addComponents(downloadButton);

			return message.reply({ embeds: [embed], components: [actionRow], allowedMentions: { repliedUser: false } });
		} else {
			return send(message.channel, notice(`<@${user.id}> n'a pas de bannière.`, config.color), { allowedMentions: { parse: [] } });
		}
	},
}