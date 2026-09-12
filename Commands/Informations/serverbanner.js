import { EmbedBuilder, ButtonBuilder, ButtonStyle, ActionRowBuilder } from 'discord.js';
import config from '#core/config.js';
import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';

export const command = {
	name: 'serverbanner',
	helpname: 'serverbanner',
	description: "Affiche la bannière du serveur",
	help: 'serverbanner',
	run: async (bot, message, args) => {
		if (await denyIfNoPerm(message, command.name, config)) return;


		// guild.banner est une chaîne, pas une fonction : l'appeler faisait planter
		// la commande à chaque utilisation.
		const banner = message.guild.bannerURL({ size: 1024 });

		if (banner) {
			const embed = new EmbedBuilder()
				.setTitle(`Bannière - ${message.guild.name}`)
				.setImage(banner)
				.setColor(config.color);

			const downloadButton = new ButtonBuilder()
				.setLabel("Télécharger")
				.setStyle(ButtonStyle.Link)
				.setURL(banner);

			const actionRow = new ActionRowBuilder().addComponents(downloadButton);

			return message.reply({ embeds: [embed], components: [actionRow], allowedMentions: { repliedUser: false } });
		} else {
			return send(message.channel, notice('Ce serveur n\'a pas de bannière.', config.color));
		}
	},
}