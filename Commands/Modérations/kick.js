import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';
import { membreCible, refusSanction } from '#core/cibles.js';
import { prevenirMembre } from '../../Utils/sanction.js';
import { enregistrerSanction, journaliser } from '../../Utils/moderation.js';

export const command = {
	name: 'kick',
	helpname: 'kick <mention/id> [raison]',
	description: 'Expulse un membre du serveur',
	help: 'kick <mention/id> [raison]',
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		if (!args[0]) {
			return send(message.channel, notice(`Usage : \`${config.prefix}kick <mention/id> [raison]\``, config.color));
		}

		const membre = await membreCible(message, args[0]);
		const refus = await refusSanction(message, membre, config);
		if (refus) return send(message.channel, notice(refus, config.color));

		const raison = args.slice(1).join(' ') || 'Aucune raison';
		await prevenirMembre(membre, message.guild, 'kick', raison, config);

		try {
			await membre.kick(`${raison} · par ${message.author.tag}`);
		} catch (error) {
			return send(message.channel, notice(`Expulsion impossible : ${error.message}`, config.color));
		}

		await enregistrerSanction(message.guild.id, membre.id, `${raison} - Kick`);
		send(message.channel, notice(`<@${membre.id}> a été expulsé. Raison : ${raison}`, config.color), { allowedMentions: { parse: [] } });
		journaliser(message.guild, config, `<@${message.author.id}> a expulsé <@${membre.id}> (${membre.id}) · ${raison}`);
	},
};
