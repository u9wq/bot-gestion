import { commandeBascule } from '#core/antiraid.js';

export const command = {
	name: 'antivanity',
	helpname: 'antivanity [on/off]',
	description: "Restaure l'URL personnalisée du serveur",
	help: "antivanity [on/off]\nSi l'URL discord.gg est changée par un membre non autorisé, l'ancienne est remise.\nSans argument, affiche l'état actuel.",
	run: commandeBascule('antivanity')
};
