import { denyIfNoPerm } from '#core/perms.js';
import { afficherPerms } from '../Paramètres/perms.js';

/**
 * +helpall affichait la même chose que +perms, en moins complet : les
 * commandes par niveau sans les rôles. Elle partage désormais son affichage
 * pour que les deux ne divergent plus.
 */
export const command = {
	name: 'helpall',
	helpname: 'helpall',
	description: 'Affiche les commandes rattachées à chaque niveau de permission',
	help: 'helpall\nMême affichage que +perms.',
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;
		return afficherPerms(message, config);
	}
};
