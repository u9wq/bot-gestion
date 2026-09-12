import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';
import { membreCible, refusSanction } from '#core/cibles.js';
import { prevenirMembre } from '../../Utils/sanction.js';
import { enregistrerSanction, journaliser, lireDuree, dureeLisible } from '../../Utils/moderation.js';

const DEFAUT = 40 * 60 * 1000;
const MAXIMUM = 28 * 24 * 60 * 60 * 1000;

export const command = {
	name: 'mute',
	helpname: 'mute <mention/id> [durée] [raison]',
	description: 'Exclut temporairement un membre (il ne peut plus écrire ni parler)',
	help: 'mute <mention/id> [durée] [raison]\nDurée : 30s, 10m, 2h, 7d… 40 minutes par défaut, 28 jours au maximum.',
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		if (!args[0]) {
			return send(message.channel, notice(`Usage : \`${config.prefix}mute <mention/id> [durée] [raison]\`\nExemple : \`${config.prefix}mute @membre 2h spam\``, config.color));
		}

		const membre = await membreCible(message, args[0]);
		const refus = await refusSanction(message, membre, config);
		if (refus) return send(message.channel, notice(refus, config.color));

		// La durée est facultative : si le deuxième mot n'en est pas une, il
		// fait partie de la raison.
		let duree = lireDuree(args[1]);
		const raison = args.slice(duree ? 2 : 1).join(' ') || 'Aucune raison';
		duree = duree || DEFAUT;

		if (duree > MAXIMUM) {
			return send(message.channel, notice('Discord limite une exclusion à 28 jours.', config.color));
		}

		await prevenirMembre(membre, message.guild, 'mute', raison, config, dureeLisible(duree));

		try {
			await membre.timeout(duree, `${raison} · par ${message.author.tag}`);
		} catch (error) {
			return send(message.channel, notice(`Exclusion impossible : ${error.message}`, config.color));
		}

		await enregistrerSanction(message.guild.id, membre.id, `${raison} - Mute (${dureeLisible(duree)})`);
		send(message.channel, notice(`<@${membre.id}> est exclu ${dureeLisible(duree)}. Raison : ${raison}`, config.color), { allowedMentions: { parse: [] } });
		journaliser(message.guild, config, `<@${message.author.id}> a exclu <@${membre.id}> (${membre.id}) pendant ${dureeLisible(duree)} · ${raison}`);
	},
};
