import { ChannelType, PermissionFlagsBits } from 'discord.js';
import db from '#core/db.js';
import config from '#core/config.js';
import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';

export const command = {
	name: 'messagelog',
	help: 'messagelog [off]',
	helpname: 'messagelog [off]',
	description: 'Active/désactive les logs messages',
	run: async (client, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;




		const action = args[0]?.toLowerCase();

		if (action === 'off') {
			let channelsObj = {};
			try {
				channelsObj = JSON.parse(
					await new Promise(res =>
						db.get(
							'SELECT channels FROM logs WHERE guild = ?',
							[message.guild.id],
							(err, row) => res(row?.channels || '{}')
						)
					)
				);
			} catch { channelsObj = {}; }

			const channelId = channelsObj["📁・message-logs"];
			if (channelId) {
				const channel = message.guild.channels.cache.get(channelId);
				if (channel) await channel.delete().catch(() => { });
				delete channelsObj["📁・message-logs"];
				db.run(
					`INSERT OR REPLACE INTO logs (guild, channels) VALUES (?, ?)`,
					[message.guild.id, JSON.stringify(channelsObj)]
				);
				return send(message.channel, notice("Les logs des messages sont désactivé.", config.color));
			} else {
				return send(message.channel, notice("Pas de logs des messages configuré.", config.color));
			}
		}

		let logsCategory = message.guild.channels.cache.find(
			c => c.type === ChannelType.GuildCategory && c.name.toLowerCase() === 'logs'
		);

		if (!logsCategory) {
			logsCategory = await message.guild.channels.create({
				name: 'Logs',
				type: ChannelType.GuildCategory,
				permissionOverwrites: [
					{
						id: message.guild.roles.everyone,
						deny: [PermissionFlagsBits.ViewChannel],
					},
					{
						id: message.guild.ownerId,
						allow: [PermissionFlagsBits.ViewChannel],
					},
				],
			});
		}

		const newChannel = message.mentions.channels.first() ||
			message.guild.channels.cache.get(args[0]) ||
			message.channel;

		if (!newChannel) {
			return send(message.channel, notice("Salon invalide", config.color));
		}

		let finalChannel = newChannel;
		if (newChannel.parentId !== logsCategory.id) {
			finalChannel = await message.guild.channels.create({
				name: "📁・message-logs",
				type: ChannelType.GuildText,
				parent: logsCategory.id,
				permissionOverwrites: [
					{
						id: message.guild.roles.everyone,
						deny: [PermissionFlagsBits.ViewChannel],
					},
					{
						id: message.guild.ownerId,
						allow: [PermissionFlagsBits.ViewChannel],
					},
				],
			});
		}

		let channelsObj = {};
		try {
			channelsObj = JSON.parse(
				await new Promise(res =>
					db.get(
						'SELECT channels FROM logs WHERE guild = ?',
						[message.guild.id],
						(err, row) => res(row?.channels || '{}')
					)
				)
			);
		} catch {
			channelsObj = {};
		}

		channelsObj["📁・message-logs"] = finalChannel.id;

		db.run(
			`INSERT OR REPLACE INTO logs (guild, channels) VALUES (?, ?)`,
			[message.guild.id, JSON.stringify(channelsObj)]
		);

		await send(message.channel, notice(`<#${finalChannel.id}>`, config.color));
	},
}