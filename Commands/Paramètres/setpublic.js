import db from '#core/db.js';
import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';

export const command = {
	name: 'setpublic',
	helpname: 'setpublic [on/off]',
	description: 'Ouvre à tout le serveur les commandes du niveau « public »',
	help: "setpublic [on/off]\nLes commandes rattachées avec `setcommand public <commandes>` deviennent utilisables par tous.\nSans argument, affiche l'état actuel.",
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const choix = args[0]?.toLowerCase();

		// Sans argument, l'ancienne version désactivait le mode public.
		if (!['on', 'off'].includes(choix)) {
			const actif = await new Promise((resolve) => {
				db.get("SELECT statut FROM public WHERE guild = ? AND statut = 'on'", [message.guild.id], (err, row) => resolve(Boolean(row)));
			});
			return send(message.channel, notice(
				`Mode public : **${actif ? 'activé' : 'désactivé'}**\n-# \`${config.prefix}setpublic on\` ou \`off\` · commandes publiques : \`${config.prefix}perms\``,
				config.color
			));
		}

		const requete = choix === 'on'
			? ["INSERT OR REPLACE INTO public (statut, guild) VALUES ('on', ?)", [message.guild.id]]
			: ['DELETE FROM public WHERE guild = ?', [message.guild.id]];

		db.run(...requete, (err) => send(message.channel, notice(
			err ? "Le mode public n'a pas pu être modifié." : `Mode public ${choix === 'on' ? 'activé' : 'désactivé'}.`,
			config.color
		)));
	},
};
