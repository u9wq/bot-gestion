import { EmbedBuilder } from 'discord.js';
import db from '#core/db.js';
import config from '#core/config.js';
import * as Discord from "discord.js";
import { denyIfNoPerm } from '#core/perms.js';
import { footerEmbed } from '#core/ui.js';

export const command = {
	name: 'helpall',
	helpname: 'helpall',
	description: "Permet d'afficher la liste des commandes par permissions",
	help: 'helpall',
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const piedDePage = await footerEmbed(message.guild, config);

		db.all(`SELECT * FROM cmdperm WHERE guild = ?`, [message.guild.id], (err, rows) => {
			if (err) {
				console.error('Erreur lors de la récupération des commandes:', err);
				return;
			}

			const embed = new Discord.EmbedBuilder()
				.setTitle('Liste des Commandes par Permissions')
				.setColor(config.color)
				.setDescription(`-# ${config.prefix}perms pour voir quelles permissions sont liées à chaque rôle`)
				.setFooter(piedDePage);

			const publicCommands = rows.filter(row => row.perm === 'public').map(row => `\`${row.command}\``);
			embed.addFields({
				name: 'Public',
				value: publicCommands.length > 0 ? publicCommands.join(', ') : ' ',
			});

			for (let i = 1; i <= 12; i++) {
				const commands = rows.filter(row => row.perm === i).map(row => `\`${row.command}\``);
				embed.addFields({
					name: `Permissions ${i}`,
					value: commands.length > 0 ? commands.join(', ') : ' '
				});
			}

			message.reply({ embeds: [embed] });
		});
	},
};