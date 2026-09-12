import db from '#core/db.js';
import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';
import { journaliser } from '../../Utils/moderation.js';
import { readChannels, writeChannels } from '../../Utils/logchannel.js';

export const command = {
	name: 'renew',
	helpname: 'renew [#salon]',
	description: 'Recrée un salon à neuf, sans ses messages',
	help: 'renew [#salon]\nLe salon est cloné avec ses permissions et sa position, puis l’ancien est supprimé.',
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const salon = message.mentions.channels.first() || message.guild.channels.cache.get(args[0]) || message.channel;

		const clone = await salon.clone({ position: salon.rawPosition, reason: `Renew par ${message.author.tag}` }).catch(() => null);
		if (!clone) {
			return send(message.channel, notice("Le salon n'a pas pu être recréé : vérifie que j'ai la permission de gérer les salons.", config.color));
		}

		const supprime = await salon.delete(`Renew par ${message.author.tag}`).then(() => true).catch(() => false);
		if (!supprime) {
			await clone.delete().catch(() => { });
			return send(message.channel, notice("L'ancien salon n'a pas pu être supprimé, rien n'a changé.", config.color));
		}

		// Un salon recréé change d'identifiant : sans ce report, un salon de logs,
		// de suggestions ou de confessions renouvelé cessait de fonctionner.
		const salons = await readChannels(message.guild.id);
		const nomLog = Object.keys(salons).find((nom) => salons[nom] === salon.id);
		if (nomLog) {
			salons[nomLog] = clone.id;
			await writeChannels(message.guild.id, salons).catch(() => { });
		}
		for (const [table, colonne, cle] of [['Confess', 'channel', 'guildId'], ['Suggest', 'channel', 'guildId'], ['vouchchannel', 'channel', 'guild'], ['joinsettings', 'channel', 'guildId']]) {
			db.run(`UPDATE ${table} SET ${colonne} = ? WHERE ${cle} = ? AND ${colonne} = ?`, [clone.id, message.guild.id, salon.id]);
		}

		const annonce = await send(clone, notice(`Salon recréé par <@${message.author.id}>.`, config.color), { allowedMentions: { parse: [] } }).catch(() => null);
		if (annonce) setTimeout(() => annonce.delete().catch(() => { }), 5000);

		journaliser(message.guild, config, `<@${message.author.id}> a recréé le salon <#${clone.id}>`);
	},
};
