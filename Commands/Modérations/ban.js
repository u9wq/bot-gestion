import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';
import { extraireId, membreCible, refusSanction } from '#core/cibles.js';
import { prevenirMembre } from '../../Utils/sanction.js';
import { enregistrerSanction, journaliser } from '../../Utils/moderation.js';

export const command = {
	name: 'ban',
	helpname: 'ban <mention/id> [raison]',
	description: 'Bannit un membre, ou un compte absent du serveur par son identifiant',
	help: "ban <mention/id> [raison]\nFonctionne aussi avec l'identifiant d'une personne qui n'est pas sur le serveur.",
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const id = extraireId(args[0]);
		if (!id) {
			return send(message.channel, notice(`Usage : \`${config.prefix}ban <mention/id> [raison]\``, config.color));
		}

		const raison = args.slice(1).join(' ') || 'Aucune raison';
		const membre = await membreCible(message, id);

		if (membre) {
			const refus = await refusSanction(message, membre, config);
			if (refus) return send(message.channel, notice(refus, config.color));
			await prevenirMembre(membre, message.guild, 'ban', raison, config);
		}

		try {
			await message.guild.bans.create(id, { reason: `${raison} · par ${message.author.tag}` });
		} catch (error) {
			return send(message.channel, notice(`Bannissement impossible : ${error.message}`, config.color));
		}

		await enregistrerSanction(message.guild.id, id, `${raison} - Ban`);
		send(message.channel, notice(`<@${id}> a été banni. Raison : ${raison}`, config.color), { allowedMentions: { parse: [] } });
		journaliser(message.guild, config, `<@${message.author.id}> a banni <@${id}> (${id}) · ${raison}`);
	},
};
