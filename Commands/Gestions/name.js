import config from '#core/config.js';
import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';

export const command = {
	name: 'name',
	helpname: 'name <texte>',
	description: "Permet de changer le nom",
	help: 'name <texte>',
	run: async (bot, message, args) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		if (args.length === 0) {
			return send(message.channel, notice('Usage : `' + config.prefix + 'name <texte>`', config.color));
		}

		const newName = args.join(' ');

		try {
			await bot.user.setUsername(newName);
			return send(message.channel, notice(`Le nouveau nom est magnifique (${newName})`, config.color));
		} catch (error) {
			console.error(error);
			return send(message.channel, notice(`Une erreur est survenue`, config.color));
		}
	},
};