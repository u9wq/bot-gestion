import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';
import { giveawayVise } from './gend.js';

export const command = {
	name: 'greroll',
	helpname: 'greroll [id du message]',
	description: "Tire un nouveau gagnant pour un giveaway terminé",
	help: "greroll [id du message]\nSans identifiant, retire au sort le dernier giveaway terminé dans ce salon.",
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const giveaway = giveawayVise(bot, message, args[0], { termine: true });
		if (!giveaway) {
			return send(message.channel, notice(args[0] ? 'Aucun giveaway terminé avec cet identifiant.' : `Aucun giveaway terminé dans ce salon. Précise l'identifiant du message : \`${config.prefix}greroll <id>\``, config.color));
		}

		try {
			await bot.giveawaysManager.reroll(giveaway.messageId, {
				messages: {
					congrat: 'Nouveau gagnant : {winners}, félicitations pour **{this.prize}** !',
					error: 'Pas assez de participants pour tirer un nouveau gagnant.'
				}
			});
		} catch (error) {
			return send(message.channel, notice(`Nouveau tirage impossible : ${error.message ?? error}`, config.color));
		}

		await message.delete().catch(() => { });
	},
};
