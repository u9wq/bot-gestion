import { sauvegarder } from '#core/config.js';
import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';

export const command = {
	name: 'setcolor',
	helpname: 'setcolor <#hex>',
	aliases: ['color'],
	description: 'Change la couleur principale du bot',
	help: "setcolor <#hex>\nExemple : setcolor #5865F2\nLes panneaux déjà publiés gardent leur couleur : republie-les pour l'appliquer. Couleurs par système : +config apparence.",
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const couleur = args[0];

		if (!couleur || !/^#[0-9a-f]{6}$/i.test(couleur)) {
			return send(message.channel, notice(
				`${couleur ? 'Couleur invalide. ' : ''}Couleur actuelle : \`${config.color}\`\nUsage : \`${config.prefix}setcolor #5865F2\``,
				config.color
			));
		}

		config.color = couleur.toUpperCase();

		try {
			await sauvegarder();
		} catch (error) {
			console.error('[CONFIG] couleur non enregistrée :', error.message);
			return send(message.channel, notice("La couleur n'a pas pu être enregistrée.", config.color));
		}

		return send(message.channel, notice(`Couleur changée : \`${config.color}\`\n-# Republie les panneaux (ticket, captcha…) pour qu'ils la prennent.`, config.color));
	},
};
