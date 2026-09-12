import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';
import { membreCible, roleCible, verifierRole } from '#core/cibles.js';
import { journaliser } from '../../Utils/moderation.js';

export const command = {
	name: 'delrole',
	helpname: 'delrole <mention/id> <@rôle/id>',
	description: "Retire un rôle à un membre",
	help: 'delrole <mention/id> <@rôle/id>',
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const membre = await membreCible(message, args[0]);
		const role = roleCible(message, args[1]);

		if (!membre || !role) {
			return send(message.channel, notice(`Usage : \`${config.prefix}delrole <mention/id> <@rôle/id>\``, config.color));
		}

		const refus = verifierRole(message, role);
		if (refus) return send(message.channel, notice(refus, config.color));

		if (!membre.roles.cache.has(role.id)) {
			return send(message.channel, notice(`<@${membre.id}> n'a pas ${role}.`, config.color), { allowedMentions: { parse: [] } });
		}

		try {
			await membre.roles.remove(role, `Par ${message.author.tag}`);
		} catch (error) {
			return send(message.channel, notice(`Retrait impossible : ${error.message}`, config.color));
		}

		send(message.channel, notice(`${role} retiré à <@${membre.id}>.`, config.color), { allowedMentions: { parse: [] } });
		journaliser(message.guild, config, `<@${message.author.id}> a retiré ${role} à <@${membre.id}> (${membre.id})`, 'rolelog');
	},
};
