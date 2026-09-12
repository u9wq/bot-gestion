import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';
import { membreCible } from '#core/cibles.js';
import { journaliser } from '../../Utils/moderation.js';

export const command = {
	name: 'unmute',
	helpname: 'unmute <mention/id>',
	description: "Lève l'exclusion temporaire d'un membre",
	help: 'unmute <mention/id>',
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const membre = await membreCible(message, args[0]);
		if (!membre) {
			return send(message.channel, notice(`Usage : \`${config.prefix}unmute <mention/id>\``, config.color));
		}
		if (!membre.isCommunicationDisabled()) {
			return send(message.channel, notice(`<@${membre.id}> n'est pas exclu.`, config.color), { allowedMentions: { parse: [] } });
		}

		try {
			await membre.timeout(null, `Par ${message.author.tag}`);
		} catch (error) {
			return send(message.channel, notice(`Impossible de lever l'exclusion : ${error.message}`, config.color));
		}

		send(message.channel, notice(`<@${membre.id}> peut de nouveau écrire et parler.`, config.color), { allowedMentions: { parse: [] } });
		journaliser(message.guild, config, `<@${message.author.id}> a levé l'exclusion de <@${membre.id}> (${membre.id})`);
	},
};
