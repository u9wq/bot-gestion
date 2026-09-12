import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';

/** Giveaway visé : l'identifiant donné, ou le dernier en cours dans le salon. */
export function giveawayVise(bot, message, id, { termine }) {
	const tous = bot.giveawaysManager.giveaways.filter((g) => g.guildId === message.guild.id && g.ended === termine);
	if (id) return tous.find((g) => g.messageId === id) ?? null;
	return tous.filter((g) => g.channelId === message.channel.id).sort((a, b) => b.startAt - a.startAt)[0] ?? null;
}

export const command = {
	name: 'gend',
	helpname: 'gend [id du message]',
	description: 'Termine un giveaway tout de suite',
	help: "gend [id du message]\nSans identifiant, termine le dernier giveaway en cours dans ce salon.",
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const giveaway = giveawayVise(bot, message, args[0], { termine: false });
		if (!giveaway) {
			return send(message.channel, notice(args[0] ? 'Aucun giveaway en cours avec cet identifiant.' : `Aucun giveaway en cours dans ce salon. Précise l'identifiant du message : \`${config.prefix}gend <id>\``, config.color));
		}

		try {
			await bot.giveawaysManager.end(giveaway.messageId);
		} catch (error) {
			return send(message.channel, notice(`Le giveaway n'a pas pu être terminé : ${error.message ?? error}`, config.color));
		}

		await message.delete().catch(() => { });
	},
};
