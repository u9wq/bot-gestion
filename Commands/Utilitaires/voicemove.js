import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';
import { membreCible } from '#core/cibles.js';

export const command = {
	name: 'voicemove',
	helpname: 'voicemove <mention/id>',
	description: 'Déplace un membre dans ton salon vocal',
	help: 'voicemove <mention/id>\nTu dois être en vocal : le membre est amené dans ton salon.',
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const membre = await membreCible(message, args[0]);
		if (!membre) return send(message.channel, notice(`Usage : \`${config.prefix}voicemove <mention/id>\``, config.color));
		if (!message.member.voice.channel) return send(message.channel, notice('Rejoins d\'abord un salon vocal.', config.color));
		if (!membre.voice.channel) return send(message.channel, notice(`<@${membre.id}> n'est pas en vocal.`, config.color), { allowedMentions: { parse: [] } });

		try {
			await membre.voice.setChannel(message.member.voice.channel);
			send(message.channel, notice(`<@${membre.id}> a été déplacé dans <#${message.member.voice.channel.id}>.`, config.color), { allowedMentions: { parse: [] } });
		} catch (error) {
			send(message.channel, notice(`Déplacement impossible : ${error.message}`, config.color));
		}
	},
};
