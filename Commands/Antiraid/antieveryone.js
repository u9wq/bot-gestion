import { commandeBascule } from '#core/antiraid.js';

export const command = {
	name: 'antieveryone',
	helpname: 'antieveryone [on/off]',
	description: "Supprime les mentions @everyone et @here",
	help: "antieveryone [on/off]\nLe message est supprimé et son auteur sanctionné, sauf owners et whitelist.\nSans argument, affiche l'état actuel.",
	run: commandeBascule('antieveryone')
};
