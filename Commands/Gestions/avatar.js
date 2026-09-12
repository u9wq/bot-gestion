import config from '#core/config.js';
import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';

export const command = {
	name: 'avatar',
	helpname: 'avatar <url>',
	description: "Permet de changer la photo de profil du bot",
	help: 'avatar <url>',
	run: async (bot, message, args) => {
		if (await denyIfNoPerm(message, command.name, config)) return;


		if (args.length === 0) {
			return send(message.channel, notice('Usage : `' + config.prefix + 'avatar <url>`', config.color));
		}

		const avatarURL = args[0];

		try {
			await bot.user.setAvatar(avatarURL);
			return send(message.channel, notice("La photo de profil a bien été changée.", config.color));
		} catch (error) {
			console.error(error);
			return send(message.channel, notice("Une erreur est survenue.", config.color));
		}
	},
}