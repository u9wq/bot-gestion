import { commandeBascule } from '#core/antiraid.js';

export const command = {
	name: 'antichannel',
	helpname: 'antichannel [on/off]',
	description: "Bloque la création et la suppression de salons",
	help: "antichannel [on/off]\nUn salon créé par un membre non autorisé est supprimé. Un salon de logs supprimé est recréé.\nSans argument, affiche l'état actuel.",
	run: commandeBascule('antichannel')
};
