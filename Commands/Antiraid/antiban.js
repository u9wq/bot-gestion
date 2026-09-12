import { commandeBascule } from '#core/antiraid.js';

export const command = {
	name: 'antiban',
	helpname: 'antiban [on/off]',
	description: "Annule les bannissements faits par un membre non autorisé",
	help: "antiban [on/off]\nUn bannissement fait par quelqu'un qui n'est ni owner ni whitelisté est annulé, et son auteur sanctionné.\nSans argument, affiche l'état actuel.",
	run: commandeBascule('antiban')
};
