import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';
import { journaliser } from '../../Utils/moderation.js';

export const command = {
	name: 'clear',
	helpname: 'clear <nombre>',
	description: 'Supprime les derniers messages du salon',
	help: "clear <nombre>\nEntre 1 et 100. Discord n'autorise pas la suppression groupée des messages de plus de 14 jours.",
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const nombre = parseInt(args[0], 10);

		// Sans nombre, l'ancienne version supprimait 100 messages d'office.
		if (!Number.isInteger(nombre) || nombre < 1 || nombre > 100) {
			return send(message.channel, notice(`Usage : \`${config.prefix}clear <nombre entre 1 et 100>\``, config.color));
		}

		await message.delete().catch(() => { });

		// Le second argument ignore les messages de plus de 14 jours au lieu de
		// faire échouer toute la suppression.
		const supprimes = await message.channel.bulkDelete(nombre, true).catch(() => null);
		if (!supprimes) {
			return send(message.channel, notice("Suppression impossible : vérifie que j'ai la permission de gérer les messages.", config.color));
		}

		const ignores = nombre - supprimes.size;
		const confirmation = await send(message.channel, notice(
			`${supprimes.size} message${supprimes.size > 1 ? 's' : ''} supprimé${supprimes.size > 1 ? 's' : ''}.` +
			(ignores > 0 ? `\n-# ${ignores} message(s) de plus de 14 jours ou inexistant(s) ignoré(s).` : ''),
			config.color
		)).catch(() => null);

		// Seul message qui s'efface volontairement : il s'agit de nettoyer le salon.
		if (confirmation) setTimeout(() => confirmation.delete().catch(() => { }), 4000);

		journaliser(message.guild, config, `<@${message.author.id}> a supprimé ${supprimes.size} message(s) dans <#${message.channel.id}>`, 'messagelog');
	},
};
