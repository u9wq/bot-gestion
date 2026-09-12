import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';

export const command = {
	name: 'voicemove',
	helpname: 'voicemove <@mention/id>',
	description: "Permet de déplacer un membre de vocal",
	help: 'voicemove <@mention/id>',
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const member = message.mentions.members.first() || await message.guild.members.fetch(args[0]).catch(() => null);
		if (!member) return send(message.channel, notice("Utilisateur introuvable.", config.color));
		if (!member.voice.channel) return send(message.channel, notice("Ce membre n'est pas en vocal.", config.color));
		if (!message.member.voice.channel) return send(message.channel, notice("Vous devez être en vocal pour utiliser cette commande.", config.color));

		try {
			await member.voice.setChannel(message.member.voice.channel);
			send(message.channel, notice(`<@${member.id}> a été move.`, config.color));
		} catch (e) {
			send(message.channel, notice("Je n'ai pas la permission de le move.", config.color));
		}
	},
}