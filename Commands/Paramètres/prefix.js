import config, { sauvegarder } from '#core/config.js';
import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';

export const command = {
	name: 'prefix',
	helpname: 'prefix [prefix]',
	description: "Permet de changer le préfixe",
	help: 'prefix [prefix]',
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const prefix = args[0];
		if (!prefix) {
			return send(message.channel, notice(`Le préfixe est ${config.prefix}.`, config.color));
		}

		config.prefix = prefix;

		try {
			await sauvegarder();
		} catch (error) {
			console.error('Erreur lors de la mise à jour du préfixe :', error);
			return send(message.channel, notice("Une erreur est survenue.", config.color));
		}

		return send(message.channel, notice(`Le préfixe est maintenant: ${prefix}`, config.color));
	},
}
