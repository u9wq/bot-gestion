import config, { sauvegarder } from '#core/config.js';
import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';

export const command = {
	name: 'setcolor',
	helpname: 'setcolor <#hex>',
	description: "Permet de changer la couleur des embed",
	aliases: ['color'],
	help: 'setcolor <#hex>',
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const color = args[0];
		if (!color || !/^#([0-9a-fA-F]{6})$/i.test(color)) {
			return send(message.channel, notice(`La couleur est ${config.color}.`, config.color));
		}

		config.color = color;

		try {
			await sauvegarder();
		} catch (error) {
			console.error('Erreur lors de la mise à jour de la couleur :', error);
			return send(message.channel, notice("Une erreur est survenue.", config.color));
		}

		return send(message.channel, notice(`La couleur est maintenant: ${color}`, config.color));
	},
}
