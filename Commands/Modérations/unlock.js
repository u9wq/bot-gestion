import { PermissionFlagsBits } from 'discord.js';
import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';
import { journaliser } from '../../Utils/moderation.js';

export const command = {
	name: 'unlock',
	helpname: 'unlock [#salon]',
	description: 'Rouvre un salon verrouillé',
	help: 'unlock [#salon]\nSans salon, déverrouille le salon courant.',
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const salon = message.mentions.channels.first() || message.channel;

		try {
			await salon.permissionOverwrites.edit(message.guild.roles.everyone, { [PermissionFlagsBits.SendMessages]: null });
		} catch (error) {
			return send(message.channel, notice(`Déverrouillage impossible : ${error.message}`, config.color));
		}

		await send(salon, notice(`Salon rouvert par <@${message.author.id}>.`, config.color), { allowedMentions: { parse: [] } });
		if (salon.id !== message.channel.id) {
			send(message.channel, notice(`<#${salon.id}> est rouvert.`, config.color));
		}

		journaliser(message.guild, config, `<@${message.author.id}> a déverrouillé <#${salon.id}>`);
	},
};
