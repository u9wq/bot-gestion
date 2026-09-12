import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';

export const command = {
	name: 'say',
	helpname: 'say <message>',
	description: 'Fait écrire un message par le bot',
	help: "say <message>\nLe message de commande est supprimé.",
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const texte = args.join(' ');
		if (!texte) {
			return send(message.channel, notice(`Usage : \`${config.prefix}say <message>\``, config.color));
		}

		await message.delete().catch(() => { });
		await message.channel.send(texte);
	},
};
