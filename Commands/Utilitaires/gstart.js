import db from '#core/db.js';
import ms from 'ms';
import { denyIfNoPerm } from '#core/perms.js';
import { getFooterName, notice, send } from '#core/ui.js';
import { SANS_PIED } from '../../Handler/giveaways.js';

export const command = {
	name: 'gstart',
	helpname: 'gstart <durée> <gagnants> <prix>',
	description: 'Lance un giveaway dans ce salon',
	help: "gstart <durée> <gagnants> <prix>\nExemple : gstart 1d 1 Nitro\nLes membres participent en réagissant. Les invitations comptées par +topinvite donnent des chances en plus.",
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const duree = ms(args[0] || '');
		const gagnants = parseInt(args[1], 10);
		const prix = args.slice(2).join(' ').trim();

		if (!duree || duree < 10000 || !Number.isInteger(gagnants) || gagnants < 1 || !prix) {
			return send(message.channel, notice(
				`Usage : \`${config.prefix}gstart <durée> <gagnants> <prix>\`\nExemple : \`${config.prefix}gstart 1d 1 Nitro\`\n-# Durée : 10m, 2h, 1d… au moins 10 secondes.`,
				config.color
			));
		}

		const invitations = await new Promise((resolve) => {
			db.all('SELECT userId, invites FROM giveaway_invites WHERE guildId = ? AND invites > 0', [message.guild.id], (err, rows) => resolve(err ? [] : rows));
		});

		// discord-giveaways sérialise la fonction de bonus en texte puis la
		// réévalue dans son propre code, où les variables d'ici n'existent pas.
		// L'ancienne fonction lisait `row` : elle levait « row is not defined »
		// et le bonus d'invitations n'a jamais été appliqué. Les valeurs sont
		// donc écrites dans le corps même de la fonction.
		const table = JSON.stringify(Object.fromEntries(invitations.map((r) => [r.userId, r.invites])));
		// eslint-disable-next-line no-new-func
		const bonus = new Function('member', `return (${table})[member.id] || null;`);

		const piedDePage = (await getFooterName(message.guild, config)) || SANS_PIED;

		try {
			await bot.giveawaysManager.start(message.channel, {
				duration: duree,
				winnerCount: gagnants,
				prize: prix,
				hostedBy: message.author,
				bonusEntries: invitations.length ? [{ bonus, cumulative: true }] : [],
				messages: {
					giveaway: '',
					giveawayEnded: '',
					drawing: 'Fin : {timestamp}',
					inviteToParticipate: '',
					winMessage: 'Félicitations {winners}, tu remportes **{this.prize}** !',
					noWinner: 'Pas assez de participants.',
					winners: 'Gagnant(s)',
					endedAt: piedDePage,
					embedFooter: piedDePage,
					hostedBy: 'Organisé par {this.hostedBy}'
				}
			});
		} catch (error) {
			return send(message.channel, notice(`Le giveaway n'a pas pu être lancé : ${error.message ?? error}`, config.color));
		}

		await message.delete().catch(() => { });
	},
};
