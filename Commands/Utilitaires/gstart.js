import db from "#core/db.js";
import ms from "ms";
import { denyIfNoPerm } from '#core/perms.js';
import { getFooterName, notice, send } from '#core/ui.js';

export const command = {
	name: 'gstart',
	helpname: 'gstart <durée> <gagnant> <prix>',
	description: 'Permet de créer un giveaway',
	help: 'gstart <durée> <gagnant> <prix>',
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const usage = () => send(message.channel, notice(`Usage : \`${config.prefix}gstart <durée> <gagnants> <prix>\`\nExemple : \`${config.prefix}gstart 1d 1 Nitro\``, config.color));

		if (!args[0] || !args[1] || !args[2]) return usage();

		let duration = args[0];
		if (!duration || isNaN(ms(duration))) return usage();

		let winnerCount = parseInt(args[1]);
		if (isNaN(winnerCount) || winnerCount <= 0) return usage();

		let prize = args.slice(2).join(" ");
		if (!prize) return usage();

		// Bas de page du giveaway : le texte de +setfooter, ou rien.
		const piedDePage = (await getFooterName(message.guild, config)) || '';

		await message.delete();

		const bonusEntries = await new Promise(resolve => {
			db.all('SELECT userId, invites FROM giveaway_invites WHERE guildId = ?',
				[message.guild.id], (err, rows) => resolve(rows || []));
		});

		bot.giveawaysManager.start(message.channel, {
			duration: ms(duration),
			winnerCount: winnerCount,
			prize: prize,
			hostedBy: message.author,
			bonusEntries: bonusEntries.map(row => ({
				bonus: (user) => {
					if (user.id === row.userId) return row.invites;
					return null;
				},
				cumulative: true,
			})),
			messages: {
				giveaway: '',
				giveawayEnded: '',
				drawing: 'Fin dans: {timestamp}',
				inviteToParticipate: '',
				timeRemaining: `Temps restant: **{duration}**`,
				winMessage: `Felicitations, {winners} a gagne **${prize}**!`,
				noWinner: 'Pas assez de participant',
				winners: "Gagnant(s)",
				endedAt: piedDePage,
				embedFooter: piedDePage,
				hostedBy: `Organise par: ${message.author}`,
			}
		});
	},
};