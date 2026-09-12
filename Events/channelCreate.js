import Discord from "discord.js"
import config from '#core/config.js';
import sendLog from "./sendlog.js";
import db from "#core/db.js";
import { estExempt } from '#core/perms.js';

export default {
	name: 'channelCreate',
	async execute(channel) {
		if (!channel.guild) return;

		db.get('SELECT antichannel FROM antiraid WHERE guild = ?', [channel.guild.id], async (err, row) => {
			if (err || !row?.antichannel) return;

			try {
				const fetchedLogs = await channel.guild.fetchAuditLogs({
					limit: 1,
					type: Discord.AuditLogEvent.ChannelCreate,
				});

				const creationLog = fetchedLogs.entries.first();
				if (!creationLog) return;

				const executor = creationLog.executor;
				if (await estExempt(executor.id, config)) return;

				await channel.delete('AntiChannel');

				const embed = new Discord.EmbedBuilder()
					.setColor(config.color)
					.setDescription(`<@${executor.id}> a effacé le salon <#${channel.id}>`)
					.setTimestamp();

				sendLog(channel.guild, embed, 'raidlog');
			} catch (error) {
				console.error('Erreur AntiChannel :', error);
			}
		});
	},
};