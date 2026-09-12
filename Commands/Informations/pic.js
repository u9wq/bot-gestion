import { EmbedBuilder, ButtonBuilder, ButtonStyle, ActionRowBuilder } from 'discord.js';
import config from '#core/config.js';
import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';
import { utilisateurCible } from '#core/cibles.js';

export const command = {
	name: 'pic',
	helpname: 'pic [mention/id]',
	aliases: [],
	description: "Permet d'afficher la photo de profil d'une personne",
	help: 'pic [mention/id]',
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;


		const user = args[0] ? await utilisateurCible(message, args[0]) : message.author;

		if (!user) {
			return send(message.channel, notice("L'utilisateur n'existe pas", config.color));
		}
		const avatarURL = user.displayAvatarURL({ dynamic: true, size: 1024 });

		const embed = new EmbedBuilder()
			.setTitle(`${user.username}`)
			.setImage(avatarURL)
			.setColor(config.color);

		const jeveux = new ButtonBuilder()
			.setLabel("Je veux l'avoir")
			.setStyle(ButtonStyle.Link)
			.setURL(avatarURL);

		const actionRow = new ActionRowBuilder().addComponents(jeveux);

		return message.reply({ embeds: [embed], components: [actionRow], allowedMentions: { repliedUser: false } });
	},
};