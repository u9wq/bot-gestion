import * as Discord from "discord.js";
import { EmbedBuilder } from "discord.js";
import config from '#core/config.js';
import sendLog from "../../Events/sendlog.js";
import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';

export const command = {
	name: 'addrole',
	helpname: 'addrole <mention/id> <@role/id>',
	description: "Ajoute un rôle à un membre.",
	help: 'addrole <mention/id> <@role/id>',
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;


		const member = message.mentions.members.first() || message.guild.members.cache.get(args[0]);

		const role = message.mentions.roles.first() || message.guild.roles.cache.get(args[1]);
		if (!role) {
			return send(message.channel, notice('Rôle invalide ou introuvable.', config.color));
		}

		if (message.member.roles.highest.position <= role.position) {
			return send(message.channel, notice("Vous ne pouvez pas ajouter un rôle supérieur au votre.", config.color));
		}

		try {
			await member.roles.add(role);
			send(message.channel, notice(`Le rôle a été ajouté à <@${member.id}>.`, config.color));

			const embed = new Discord.EmbedBuilder()
				.setColor(config.color)
				.setDescription(`<@${message.author.id}> a ajouté le role ${role} (<@${role.id}>) à <@${member.id}> (${member.id})`)
				.setTimestamp();

			sendLog(message.guild, embed, 'rolelog');
		} catch (error) {
			console.error(error);
			return
		}
	},
}