import * as Discord from "discord.js";
import db from "#core/db.js";
import { EmbedBuilder } from "discord.js";
import config from '#core/config.js';
import sendLog from "../../Events/sendlog.js";
import ms from "ms";
import { denyIfNoPerm } from '#core/perms.js';
import { prevenirMembre } from '../../Utils/sanction.js';
import { notice, send } from '#core/ui.js';

export const command = {
	name: 'vmute',
	helpname: 'vmute <mention/id> <durée> <raison>',
	description: "Permet de mute une personne en vocal.",
	help: 'vmute <mention/id> <1m/1h/1d> <raison>',
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const user = message.mentions.members.first() || await message.guild.members.fetch(args[0]).catch(() => null);
		if (!user) {
			return send(message.channel, notice("L'utilisateur n'existe pas.", config.color));
		}
		if (message.member.roles.highest.position <= user.roles.highest.position) {
			return send(message.channel, notice("Vous ne pouvez pas mute vocal un membre supérieur à vous.", config.color));
		}

		const duration = args[1];
		if (!duration || !ms(duration)) {
			return send(message.channel, notice("Format: 1m, 1h, 1d", config.color));
		}

		const reason = args.slice(2).join(' ');
		if (!reason) {
			return send(message.channel, notice("Veuillez fournir une raison.", config.color));
		}

		if (!user.voice.channel) {
			return send(message.channel, notice("L'utilisateur n'est pas dans une vocal.", config.color));
		}

		try {
			await prevenirMembre(user, message.guild, 'vmute', reason, config, duration);
			await user.voice.setMute(true, reason);
			send(message.channel, notice(`<@${user.id}> a été mute vocal  ${ms(ms(duration), { long: true })} pour ${reason}`, config.color));
			const embed = new Discord.EmbedBuilder()
				.setColor(config.color)
				.setDescription(`<@${message.author.id}> a mute <@${user.id}> (${user.id}) pendant ${ms(ms(duration), { long: true })} pour ${reason}`)
				.setTimestamp();

			sendLog(message.guild, embed, 'voicelog');
			setTimeout(async () => {
				try {
					await user.voice.setMute(false, "UnVmute");
					console.log(`${user.user.tag} a été unmute après ${duration}.`);
				} catch (error) {
					console.error(`Erreur lors du unmute de ${user.user.tag} :`, error);
				}
			}, ms(duration));
		} catch (error) {
			console.error('Erreur lors du mute vocal :', error);
			return send(message.channel, notice("Une erreur est survenue.", config.color));
		}

		db.run(`INSERT INTO sanctions (userId, raison, date, guild) VALUES (?, ?, ?, ?)`, [user.id, `${reason} - Mute vocal (${duration})`, new Date().toISOString(), message.guild.id], function (err) {
			if (err) {
				console.error('Erreur lors de l\'ajout de la sanction :', err);
				return send(message.channel, notice("Une erreur est survenue.", config.color));
			}
		});
	},
}