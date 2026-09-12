import { commandeBascule } from '#core/antiraid.js';

export const command = {
	name: 'antiupdate',
	helpname: 'antiupdate [on/off]',
	description: "Sanctionne la modification des paramètres du serveur",
	help: "antiupdate [on/off]\nNom, icône, salons système… : toute modification par un membre non autorisé est sanctionnée.\nSans argument, affiche l'état actuel.",
	run: commandeBascule('antiupdate')
};
