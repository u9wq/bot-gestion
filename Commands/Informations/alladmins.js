import { EmbedBuilder, PermissionsBitField } from 'discord.js';
import { denyIfNoPerm } from '#core/perms.js';
import { footerEmbed, notice, send } from '#core/ui.js';

export const command = {
	name: 'alladmins',
	helpname: 'alladmins',
	description: "Permet d'afficher la liste des administrateurs",
	help: 'alladmins',
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const piedDePage = await footerEmbed(message.guild, config);

		const admins = message.guild.members.cache.filter(member => member.permissions.has(PermissionsBitField.Flags.Administrator));

		if (admins.size === 0) {
			return send(message.channel, notice("Aucun administrateur/trices sur le serveur.", config.color));
		}

		const embed = new EmbedBuilder()
			.setTitle('Liste des Administrateur/trices')
			.setDescription(admins.map(admin => `<@${admin.user.id}> - ${admin.user.id}`).join('\n'))
			.setColor(config.color)
			.setFooter(piedDePage);

		return message.reply({ embeds: [embed], allowedMentions: { repliedUser: false } });
	},
}