import { PermissionFlagsBits } from 'discord.js';
import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';
import { journaliser } from '../../Utils/moderation.js';

export const command = {
	name: 'lock',
	helpname: 'lock [#salon]',
	description: "Empêche les membres d'écrire dans un salon",
	help: 'lock [#salon]\nSans salon, verrouille le salon courant. +unlock pour rouvrir.',
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const salon = message.mentions.channels.first() || message.channel;

		try {
			await salon.permissionOverwrites.edit(message.guild.roles.everyone, { [PermissionFlagsBits.SendMessages]: false });
		} catch (error) {
			return send(message.channel, notice(`Verrouillage impossible : ${error.message}`, config.color));
		}

		// Le message reste : les membres doivent voir pourquoi ils ne peuvent
		// plus écrire. L'ancienne version l'effaçait au bout de trois secondes.
		await send(salon, notice(`Salon verrouillé par <@${message.author.id}>.`, config.color), { allowedMentions: { parse: [] } });
		if (salon.id !== message.channel.id) {
			send(message.channel, notice(`<#${salon.id}> est verrouillé.`, config.color));
		}

		journaliser(message.guild, config, `<@${message.author.id}> a verrouillé <#${salon.id}>`);
	},
};
