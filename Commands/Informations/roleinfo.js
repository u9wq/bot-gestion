import { EmbedBuilder, PermissionsBitField } from 'discord.js';
import config from '#core/config.js';
import { denyIfNoPerm } from '#core/perms.js';
import { footerEmbed, notice, send } from '#core/ui.js';
import { roleCible } from '#core/cibles.js';

export const command = {
	name: 'roleinfo',
	helpname: 'roleinfo <mention/id>',
	description: "Affiche des informations sur un rôle",
	help: 'roleinfo <mention/id>',
	run: async (bot, message, args) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const piedDePage = await footerEmbed(message.guild, config);

		const role = roleCible(message, args[0]);

		if (!role) {
			return send(message.channel, notice(`Usage : \`${config.prefix}roleinfo <@rôle/id>\``, config.color));
		}

		const memberCount = role.members.size;

		const embed = new EmbedBuilder()
			.setTitle(`Information sur le rôle`)
			.setColor(role.color || config.color)
			.addFields(
				{ name: 'Nom', value: role.name, inline: true },
				{ name: 'ID', value: role.id, inline: true },
				{ name: 'Couleur', value: role.hexColor, inline: true },
				{ name: 'Mention', value: role.mentionable ? 'Oui' : 'Non', inline: true },
				{ name: 'Affiché séparément', value: role.hoist ? 'Oui' : 'Non', inline: true },
				{ name: 'Nombre de membres', value: `${memberCount}`, inline: true },
				{ name: 'Permissions', value: role.permissions.has(PermissionsBitField.Flags.Administrator) ? 'Administrateur (toutes les permissions)' : (role.permissions.toArray().join(', ').slice(0, 1000) || 'Aucune'), inline: false }
			)
			.setFooter(piedDePage);

		return message.reply({ embeds: [embed], allowedMentions: { repliedUser: false } });
	},
}