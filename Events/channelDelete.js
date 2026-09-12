import { AuditLogEvent, ChannelType } from 'discord.js';
import db from '#core/db.js';
import { protections, executeurRecent, estProtege, sanctionner } from '#core/antiraid.js';
import { readChannels, writeChannels } from '../Utils/logchannel.js';

export default {
	name: 'channelDelete',
	async execute(channel, bot, config) {
		if (!channel?.guild) return;

		// Un salon temporaire ou un ticket supprimé à la main laissait sa ligne en
		// base : on nettoie dans tous les cas, protection active ou non.
		db.run('DELETE FROM tempvoc_channels WHERE channelId = ?', [channel.id]);
		db.run('DELETE FROM ticketchannel WHERE channelId = ?', [channel.id]);

		if (!(await protections(channel.guild.id)).antichannel) return;

		const auteur = await executeurRecent(channel.guild, AuditLogEvent.ChannelDelete, { cible: channel.id });
		if (!auteur || await estProtege(channel.guild, auteur.id, config)) return;

		let detail = `a supprimé le salon \`${channel.name}\`.`;

		// Un salon de logs est recréé à l'identique : sans lui, la suite de
		// l'attaque ne serait plus journalisée.
		const salons = await readChannels(channel.guild.id);
		const nomLog = Object.keys(salons).find((nom) => salons[nom] === channel.id);

		if (nomLog) {
			const recree = await channel.guild.channels.create({
				name: channel.name,
				type: ChannelType.GuildText,
				parent: channel.parentId,
				position: channel.rawPosition,
				permissionOverwrites: channel.permissionOverwrites.cache.map((o) => ({
					id: o.id, allow: o.allow.bitfield, deny: o.deny.bitfield
				}))
			}).catch(() => null);

			if (recree) {
				salons[nomLog] = recree.id;
				await writeChannels(channel.guild.id, salons).catch(() => { });
				detail += ` Salon de logs recréé : <#${recree.id}>.`;
			}
		}

		await sanctionner(channel.guild, auteur.id, 'antichannel', config, detail);
	}
};
