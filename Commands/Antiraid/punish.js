import db from '#core/db.js';
import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';
import { MODULES, SANCTIONS } from '#core/antiraid.js';

export const command = {
	name: 'punish',
	helpname: 'punish [module] [ban/kick/derank/timeout]',
	description: 'Choisit la sanction appliquée par chaque protection',
	help: "punish [module] [ban/kick/derank/timeout]\nExemple : punish antiban ban\nSans argument, renvoie vers +protect qui affiche toutes les sanctions.",
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const module = args[0]?.toLowerCase();
		const sanction = args[1]?.toLowerCase();

		if (!module || !MODULES[module] || !SANCTIONS.includes(sanction)) {
			return send(message.channel, notice(
				`Usage : \`${config.prefix}punish <module> <${SANCTIONS.join('/')}>\`\n` +
				`Modules : ${Object.keys(MODULES).map((m) => `\`${m}\``).join(', ')}\n` +
				`-# Les sanctions en place s'affichent avec \`${config.prefix}protect\`.`,
				config.color
			));
		}

		db.run(
			'INSERT INTO punish (guild, module, punition) VALUES (?, ?, ?) ON CONFLICT(guild, module) DO UPDATE SET punition = excluded.punition',
			[message.guild.id, module, sanction],
			(err) => send(message.channel, notice(
				err ? "La sanction n'a pas pu être enregistrée." : `**${MODULES[module].libelle}** sanctionnera désormais par \`${sanction}\`.`,
				config.color
			))
		);
	},
};
