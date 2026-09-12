import * as Discord from "discord.js";
import db from "#core/db.js";
import { EmbedBuilder } from "discord.js";
import config from '#core/config.js';
import sendLog from "../../Events/sendlog.js";
import { denyIfNoPerm } from '#core/perms.js';
import { prevenirMembre } from '../../Utils/sanction.js';
import { notice, send } from '#core/ui.js';

export const command = {
	name: 'warn',
	helpname: 'warn <mention/id> <raison>',
	description: "Permet de sanctionner un membre",
	help: 'warn <mention/id> <raison>',
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;


		const user = message.mentions.users.first() || await bot.users.fetch(args[0]).catch(() => null);
		if (!user) {
			return send(message.channel, notice("L'utilisateur n'existe pas.", config.color));
		}

		const member = message.guild.members.cache.get(user.id);
		if (member && message.member.roles.highest.position <= member.roles.highest.position) {
			return send(message.channel, notice("Vous ne pouvez pas warn un membre supérieur à vous.", config.color));
		}

		const reason = args.slice(1).join(' ');
		if (!reason) {
			return send(message.channel, notice("Veuillez fournir une raison.", config.color));
		}

		await prevenirMembre(user, message.guild, 'warn', reason, config);

		db.run(`INSERT INTO sanctions (userId, raison, date, guild) VALUES (?, ?, ?, ?)`, [user.id, reason, new Date().toISOString(), message.guild.id], function (err) {
			if (err) {
				console.error(err);
				return
			}

			send(message.channel, notice(`<@${user.id}> a été warn pour: ${reason}`, config.color));
			const embed = new Discord.EmbedBuilder()
				.setColor(config.color)
				.setDescription(`<@${message.author.id}> a warn <@${user.id}> (${user.id}) pour ${reason}`)
				.setTimestamp();

			sendLog(message.guild, embed, 'modlog');
		});
	},
}