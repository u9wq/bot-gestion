import * as Discord from "discord.js";
import db from "#core/db.js";
import { EmbedBuilder } from "discord.js";
import config from '#core/config.js';
import sendLog from "../../Events/sendlog.js";
import { denyIfNoPerm } from '#core/perms.js';
import { prevenirMembre } from '../../Utils/sanction.js';
import { notice, send } from '#core/ui.js';

export const command = {
	name: 'derank',
	helpname: 'derank <mention/id> <raison>',
	description: "Permet de derank un membre.",
	help: 'derank <mention/id> <raison>',
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const user = message.mentions.members.first() || await message.guild.members.fetch(args[0]).catch(() => null);
		if (!user) {
			return send(message.channel, notice("L'utilisateur n'existe pas.", config.color));
		}

		if (message.member.roles.highest.position <= user.roles.highest.position) {
			return send(message.channel, notice("Vous ne pouvez pas derank un membre supérieur à vous.", config.color));
		}

		const reason = args.slice(1).join(' ');
		if (!reason) {
			return send(message.channel, notice("Veuillez fournir une raison.", config.color));
		}

		try {
			await prevenirMembre(user, message.guild, 'derank', reason, config);
			await user.roles.set([]);
			send(message.channel, notice(`<@${user.id}> a été derank.`, config.color));
			const embed = new Discord.EmbedBuilder()
				.setColor(config.color)
				.setDescription(`<@${message.author.id}> a derank <@${user.id}> (${user.id}) pour ${reason}`)
				.setTimestamp();

			sendLog(message.guild, embed, 'modlog');
		} catch (error) {
			console.error('Erreur lors du retrait des rôles :', error);
			return send(message.channel, notice("Une erreur est survenue.", config.color));
		}

		db.run(`INSERT INTO sanctions (userId, raison, date, guild) VALUES (?, ?, ?, ?)`, [user.id, reason + '- Derank', new Date().toISOString(), message.guild.id], function (err) {
			if (err) {
				console.error('Erreur lors de l\'ajout de la sanction :', err);
				return send(message.channel, notice("Une erreur est survenue.", config.color));
			}

		});
	},
}