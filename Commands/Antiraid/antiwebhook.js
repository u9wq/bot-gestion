import { commandeBascule } from '#core/antiraid.js';

export const command = {
	name: 'antiwebhook',
	helpname: 'antiwebhook [on/off]',
	description: "Supprime les webhooks créés par un membre non autorisé",
	help: "antiwebhook [on/off]\nLes webhooks servent souvent à spammer : ceux créés sans autorisation sont supprimés.\nSans argument, affiche l'état actuel.",
	run: commandeBascule('antiwebhook')
};
