import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';
import { membreCible, roleCible, verifierRole } from '#core/cibles.js';
import { journaliser } from '../../Utils/moderation.js';

export const command = {
	name: 'addrole',
	helpname: 'addrole <mention/id> <@rôle/id>',
	description: 'Ajoute un rôle à un membre',
	help: 'addrole <mention/id> <@rôle/id>',
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const membre = await membreCible(message, args[0]);
		const role = roleCible(message, args[1]);

		if (!membre || !role) {
			return send(message.channel, notice(`Usage : \`${config.prefix}addrole <mention/id> <@rôle/id>\``, config.color));
		}

		const refus = verifierRole(message, role);
		if (refus) return send(message.channel, notice(refus, config.color));

		if (membre.roles.cache.has(role.id)) {
			return send(message.channel, notice(`<@${membre.id}> a déjà ${role}.`, config.color), { allowedMentions: { parse: [] } });
		}

		try {
			await membre.roles.add(role, `Par ${message.author.tag}`);
		} catch (error) {
			return send(message.channel, notice(`Ajout impossible : ${error.message}`, config.color));
		}

		send(message.channel, notice(`${role} ajouté à <@${membre.id}>.`, config.color), { allowedMentions: { parse: [] } });
		journaliser(message.guild, config, `<@${message.author.id}> a ajouté ${role} à <@${membre.id}> (${membre.id})`, 'rolelog');
	},
};

