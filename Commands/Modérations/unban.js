import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';
import { extraireId } from '#core/cibles.js';
import { journaliser } from '../../Utils/moderation.js';

export const command = {
	name: 'unban',
	helpname: 'unban <id>',
	description: "Lève le bannissement d'une personne",
	help: 'unban <id>',
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const id = extraireId(args[0]);
		if (!id) {
			return send(message.channel, notice(`Usage : \`${config.prefix}unban <id>\``, config.color));
		}

		const ban = await message.guild.bans.fetch(id).catch(() => null);
		if (!ban) {
			return send(message.channel, notice(`<@${id}> n'est pas banni.`, config.color), { allowedMentions: { parse: [] } });
		}

		try {
			await message.guild.bans.remove(id, `Par ${message.author.tag}`);
		} catch (error) {
			return send(message.channel, notice(`Débannissement impossible : ${error.message}`, config.color));
		}

		send(message.channel, notice(`${ban.user.tag} a été débanni.`, config.color));
		journaliser(message.guild, config, `<@${message.author.id}> a débanni <@${id}> (${id})`);
	},
};
