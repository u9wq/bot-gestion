import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';
import { membreCible, refusSanction } from '#core/cibles.js';
import { prevenirMembre } from '../../Utils/sanction.js';
import { enregistrerSanction, journaliser, lireDuree, dureeLisible, memoriserVmute } from '../../Utils/moderation.js';

export const command = {
	name: 'vmute',
	helpname: 'vmute <mention/id> <durée> [raison]',
	description: 'Rend un membre muet en vocal pendant une durée donnée',
	help: "vmute <mention/id> <durée> [raison]\nDurée : 10m, 2h, 1d… Le membre est démuté automatiquement, même si le bot redémarre entre-temps.",
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const duree = lireDuree(args[1]);
		if (!args[0] || !duree) {
			return send(message.channel, notice(`Usage : \`${config.prefix}vmute <mention/id> <durée> [raison]\`\nExemple : \`${config.prefix}vmute @membre 30m\``, config.color));
		}

		const membre = await membreCible(message, args[0]);
		const refus = await refusSanction(message, membre, config);
		if (refus) return send(message.channel, notice(refus, config.color));

		if (!membre.voice.channel) {
			return send(message.channel, notice(`<@${membre.id}> n'est pas en vocal.`, config.color), { allowedMentions: { parse: [] } });
		}

		const raison = args.slice(2).join(' ') || 'Aucune raison';
		await prevenirMembre(membre, message.guild, 'vmute', raison, config, dureeLisible(duree));

		try {
			await membre.voice.setMute(true, `${raison} · par ${message.author.tag}`);
		} catch (error) {
			return send(message.channel, notice(`Mute vocal impossible : ${error.message}`, config.color));
		}

		memoriserVmute(message.guild, membre.id, Date.now() + duree);
		await enregistrerSanction(message.guild.id, membre.id, `${raison} - Mute vocal (${dureeLisible(duree)})`);

		send(message.channel, notice(`<@${membre.id}> est muet en vocal pendant ${dureeLisible(duree)}. Raison : ${raison}`, config.color), { allowedMentions: { parse: [] } });
		journaliser(message.guild, config, `<@${message.author.id}> a rendu muet <@${membre.id}> (${membre.id}) pendant ${dureeLisible(duree)} · ${raison}`, 'voicelog');
	},
};
