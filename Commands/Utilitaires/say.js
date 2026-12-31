import { PermissionFlagsBits } from 'discord.js';
import { denyIfNoPerm, estOwner } from '#core/perms.js';
import { notice, send } from '#core/ui.js';

export const command = {
	name: 'say',
	helpname: 'say <message>',
	description: 'Fait écrire un message par le bot',
	help: "say <message>\nLe message de commande est supprimé.\n@everyone, @here et les rôles ne notifient que si tu as toi-même la permission de les mentionner dans ce salon.",
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const texte = args.join(' ');
		if (!texte) {
			return send(message.channel, notice(`Usage : \`${config.prefix}say <message>\``, config.color));
		}

		// Le bot a souvent le droit de notifier tout le serveur : il ne le prête
		// qu'à quelqu'un qui l'a déjà dans ce salon, ou à un owner.
		const mentionneTout = message.channel.permissionsFor(message.member)?.has(PermissionFlagsBits.MentionEveryone)
			|| await estOwner(message.author.id, config);

		await message.delete().catch(() => { });
		await message.channel.send({
			content: texte,
			allowedMentions: { parse: mentionneTout ? ['users', 'roles', 'everyone'] : ['users'] }
		});
	},
};
