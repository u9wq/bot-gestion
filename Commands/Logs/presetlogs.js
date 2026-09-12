import { denyIfNoPerm } from '#core/perms.js';
import { installerDepuisCommande } from './configlog.js';

/**
 * +presetlogs faisait la même chose que +configlog, avec d'autres règles de
 * visibilité. Gardée pour ceux qui en ont l'habitude, elle en partage
 * désormais le fonctionnement.
 */
export const command = {
	name: 'presetlogs',
	helpname: 'presetlogs [off]',
	description: 'Installe tous les salons de logs en une fois (identique à configlog)',
	help: 'presetlogs [off]\nMême effet que +configlog.',
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;
		return installerDepuisCommande(message, args, config);
	}
};
