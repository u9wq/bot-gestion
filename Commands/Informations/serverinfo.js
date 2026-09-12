import { EmbedBuilder } from 'discord.js';
import { denyIfNoPerm } from '#core/perms.js';
import { footerEmbed } from '#core/ui.js';

export const command = {
	name: 'serverinfo',
	helpname: 'serverinfo',
	description: 'Affiche les informations du serveur',
	help: 'serverinfo',
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const guild = message.guild;
		const owner = await guild.fetchOwner().catch(() => null);

		const embed = new EmbedBuilder()
			.setTitle(guild.name)
			.setThumbnail(guild.iconURL({ size: 1024 }))
			.setColor(config.color)
			.addFields(
				{ name: 'Propriétaire', value: owner ? `<@${owner.id}>` : 'Inconnu', inline: true },
				{ name: 'Membres', value: `${guild.memberCount}`, inline: true },
				{ name: 'Boosts', value: `${guild.premiumSubscriptionCount ?? 0} (niveau ${guild.premiumTier})`, inline: true },
				{ name: 'Salons', value: `${guild.channels.cache.size}`, inline: true },
				{ name: 'Rôles', value: `${guild.roles.cache.size}`, inline: true },
				{ name: 'Emojis', value: `${guild.emojis.cache.size}`, inline: true },
				{ name: 'Créé', value: `<t:${Math.floor(guild.createdTimestamp / 1000)}:F> (<t:${Math.floor(guild.createdTimestamp / 1000)}:R>)`, inline: false },
				{ name: 'Identifiant', value: guild.id, inline: false }
			)
			.setImage(guild.bannerURL({ size: 1024 }))
			.setFooter(await footerEmbed(guild, config));

		// L'embed était construit puis jamais envoyé : la commande ne répondait rien.
		return message.reply({ embeds: [embed], allowedMentions: { repliedUser: false } });
	},
};
