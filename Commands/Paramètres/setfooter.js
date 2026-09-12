import { denyIfNoPerm } from '#core/perms.js';
import { getFooterName, setFooterName, clearFooterName, notice, send } from '#core/ui.js';

export const command = {
	name: 'setfooter',
	helpname: 'setfooter <nom/off>',
	aliases: ['footer'],
	description: 'Permet de choisir le nom affiché dans le bas des panneaux',
	help: "setfooter <nom/off>\nDésactivé par défaut : aucun panneau n'affiche de bas de page tant qu'aucun nom n'est défini.\nSans argument, affiche l'état actuel.",
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const actuel = await getFooterName(message.guild, config);

		if (!args[0]) {
			return send(message.channel, notice(
				actuel
					? `Bas de page actif : **${actuel}**\nPour le retirer : \`${config.prefix}setfooter off\``
					: `Bas de page désactivé, aucun panneau n'en affiche.\nPour l'activer : \`${config.prefix}setfooter <nom>\``,
				config.color
			));
		}

		if (['off', 'reset', 'none'].includes(args[0].toLowerCase())) {
			if (!actuel) {
				return send(message.channel, notice('Le bas de page est déjà désactivé.', config.color));
			}
			await clearFooterName(message.guild);
			return send(message.channel, notice(
				"Bas de page désactivé. Plus aucun panneau n'en affichera.",
				config.color
			));
		}

		const nom = args.join(' ').trim();

		if (nom.length > 60) {
			return send(message.channel, notice('Le nom ne peut pas dépasser 60 caractères.', config.color));
		}

		await setFooterName(message.guild, nom);

		return send(message.channel, notice(
			`Bas de page activé, il s'affichera ainsi sur tous les panneaux et embeds :\n-# ${nom}`,
			config.color
		));
	},
};
