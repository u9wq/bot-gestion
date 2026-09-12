import db from '#core/db.js';
import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';

export const command = {
	name: 'ghostping',
	helpname: 'ghostping <#salon...> | off',
	description: 'Mentionne les nouveaux membres dans des salons, puis efface la mention',
	help: "ghostping <#salon> [#salon...]\nLe nouveau membre reçoit une notification vers ces salons sans que la mention reste visible. Désactiver : ghostping off.",
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		if (args[0]?.toLowerCase() === 'off') {
			return db.run('DELETE FROM ghostping WHERE guild = ?', [message.guild.id], (err) => {
				send(message.channel, notice(err ? "Le ghostping n'a pas pu être désactivé." : 'Ghostping désactivé.', config.color));
			});
		}

		const salons = [...new Set(args.join(' ').split(/[\s,]+/).map((a) => a.replace(/[<#>]/g, '')).filter((id) => message.guild.channels.cache.get(id)?.isTextBased()))];

		if (salons.length === 0) {
			return send(message.channel, notice(`Usage : \`${config.prefix}ghostping #salon [#salon...]\` ou \`${config.prefix}ghostping off\``, config.color));
		}

		db.run('INSERT OR REPLACE INTO ghostping (guild, channels) VALUES (?, ?)', [message.guild.id, salons.join(',')], (err) => {
			send(message.channel, notice(
				err ? "Le ghostping n'a pas pu être enregistré." : `Ghostping actif dans ${salons.map((id) => `<#${id}>`).join(', ')}.`,
				config.color
			));
		});
	},
};
