import db from '#core/db.js';
import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';
import { salonsPiconly, invaliderPiconly } from '../../Utils/piconly.js';

export const command = {
	name: 'piconly',
	helpname: 'piconly [#salon] [off]',
	description: 'Réserve un salon aux images : les messages sans fichier sont supprimés',
	help: "piconly [#salon] [off]\n`piconly #salon` l'active, `piconly #salon off` le retire. Sans argument, liste les salons concernés.\nLes owners et la whitelist peuvent toujours écrire.",
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const salon = message.mentions.channels.first() || message.guild.channels.cache.get(args[0]);

		if (!salon) {
			const salons = [...(await salonsPiconly(message.guild.id))];
			return send(message.channel, notice(
				(salons.length ? `Salons images uniquement : ${salons.map((id) => `<#${id}>`).join(', ')}` : 'Aucun salon en images uniquement.') +
				`\n-# \`${config.prefix}piconly #salon\` pour activer, \`${config.prefix}piconly #salon off\` pour retirer.`,
				config.color
			));
		}

		const retirer = args.some((a) => a.toLowerCase() === 'off');
		const requete = retirer
			? ['DELETE FROM piconly_channels WHERE guild = ? AND channel_id = ?', [message.guild.id, salon.id]]
			: ['INSERT OR REPLACE INTO piconly_channels (guild, channel_id) VALUES (?, ?)', [message.guild.id, salon.id]];

		db.run(...requete, (err) => {
			invaliderPiconly(message.guild.id);
			send(message.channel, notice(
				err ? "Le réglage n'a pas pu être enregistré."
					: retirer ? `<#${salon.id}> accepte de nouveau tous les messages.` : `<#${salon.id}> n'accepte plus que les images et fichiers.`,
				config.color
			));
		});
	},
};
