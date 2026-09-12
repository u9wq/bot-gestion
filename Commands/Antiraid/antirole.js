import { commandeBascule } from '#core/antiraid.js';

export const command = {
	name: 'antirole',
	helpname: 'antirole [on/off]',
	description: "Retire les rôles ajoutés par un membre non autorisé",
	help: "antirole [on/off]\nLe rôle ajouté est retiré aussitôt et la personne qui l'a donné est sanctionnée.\nSans argument, affiche l'état actuel.",
	run: commandeBascule('antirole')
};
