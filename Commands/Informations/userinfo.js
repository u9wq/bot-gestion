import { EmbedBuilder } from 'discord.js';
import config from '#core/config.js';
import { denyIfNoPerm } from '#core/perms.js';
import { footerEmbed, notice, send } from '#core/ui.js';

export const command = {
	name: 'userinfo',
	helpname: 'userinfo [mention/id]',
	description: "Permet d'afficher des informations sur un membre du serveur",
	help: 'userinfo [mention/id]',
	run: async (bot, message, args) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const piedDePage = await footerEmbed(message.guild, config);


		const user = message.mentions.users.first() || (args[0] ? await bot.users.fetch(args[0]).catch(() => null) : message.author);

		if (!user) {
			return send(message.channel, notice("L'utilisateur n'existe pas ou n'est pas sur le serveur.", config.color));
		}

		const member = await message.guild.members.fetch(user.id);

		const embed = new EmbedBuilder()
			.setTitle(`Information - ${user.username}`)
			.setThumbnail(user.displayAvatarURL({ dynamic: true, size: 1024 }))
			.setColor(config.color)
			.addFields(
				{ name: 'Nom', value: user.tag, inline: true },
				{ name: 'Surnom', value: member.nickname || 'Aucun', inline: true },
				{ name: 'ID', value: user.id, inline: true },
				{ name: 'Compte créé le', value: `<t:${Math.floor(user.createdTimestamp / 1000)}:F>`, inline: true },
				{ name: 'Sur le serveur depuis', value: `<t:${Math.floor(member.joinedTimestamp / 1000)}:F>`, inline: true },
				{ name: 'Rôles', value: member.roles.cache.map(role => role.name).join(', ') || 'Aucun', inline: false },
			)
			.setFooter(piedDePage);

		return message.reply({ embeds: [embed], allowedMentions: { repliedUser: false } });
	},
}