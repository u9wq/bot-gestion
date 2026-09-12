import { commandeBascule } from '#core/antiraid.js';

export const command = {
	name: 'antibot',
	helpname: 'antibot [on/off]',
	description: "Expulse les bots ajoutés par un membre non autorisé",
	help: "antibot [on/off]\nUn bot ajouté par un owner ou un membre whitelisté est accepté ; sinon il est expulsé et la personne sanctionnée.\nSans argument, affiche l'état actuel.",
	run: commandeBascule('antibot')
};
