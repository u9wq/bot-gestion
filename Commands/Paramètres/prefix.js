import { sauvegarder } from '#core/config.js';
import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';

export const command = {
	name: 'prefix',
	helpname: 'prefix [préfixe]',
	description: 'Change le préfixe des commandes',
	help: "prefix [préfixe]\nExemple : prefix !\nEn cas d'oubli, mentionne le bot : il rappelle son préfixe.",
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const prefixe = args[0];
		if (!prefixe) {
			return send(message.channel, notice(`Préfixe actuel : \`${config.prefix}\`\nUsage : \`${config.prefix}prefix <nouveau>\``, config.color));
		}
		if (prefixe.length > 5) {
			return send(message.channel, notice('Le préfixe ne peut pas dépasser 5 caractères.', config.color));
		}

		config.prefix = prefixe;

		try {
			await sauvegarder();
		} catch (error) {
			console.error('[CONFIG] préfixe non enregistré :', error.message);
			return send(message.channel, notice("Le préfixe n'a pas pu être enregistré.", config.color));
		}

		return send(message.channel, notice(`Préfixe changé : \`${prefixe}\`\nExemple : \`${prefixe}help\``, config.color));
	},
};
