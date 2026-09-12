import { ChannelType } from 'discord.js';
import db from '#core/db.js';
import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';

export const command = {
	name: 'tempvoc',
	helpname: 'tempvoc <id salon vocal> [id catégorie] | off',
	description: 'Crée un salon vocal personnel pour chaque membre qui rejoint un salon donné',
	help: "tempvoc <id salon vocal> [id catégorie]\nQuand un membre rejoint ce salon, le bot lui crée son propre vocal et l'y déplace ; le vocal est supprimé quand il se vide.\nSans catégorie, celle du salon vocal est utilisée. Désactiver : tempvoc off.",
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		if (args[0]?.toLowerCase() === 'off') {
			return db.run('DELETE FROM tempvoc WHERE guildId = ?', [message.guild.id], (err) => {
				send(message.channel, notice(err ? "Les vocaux temporaires n'ont pas pu être désactivés." : 'Vocaux temporaires désactivés.', config.color));
			});
		}

		const salon = message.guild.channels.cache.get(args[0]?.replace(/[<#>]/g, ''));
		const categorie = args[1] ? message.guild.channels.cache.get(args[1]) : salon?.parent;

		if (!salon || salon.type !== ChannelType.GuildVoice || !categorie || categorie.type !== ChannelType.GuildCategory) {
			return send(message.channel, notice(
				`Usage : \`${config.prefix}tempvoc <id salon vocal> [id catégorie]\` ou \`${config.prefix}tempvoc off\`\n-# Clic droit sur le salon vocal > Copier l'identifiant (mode développeur activé).`,
				config.color
			));
		}

		db.run('INSERT OR REPLACE INTO tempvoc (guildId, channel, category) VALUES (?, ?, ?)', [message.guild.id, salon.id, categorie.id], (err) => {
			send(message.channel, notice(
				err ? "Les vocaux temporaires n'ont pas pu être enregistrés." : `Vocaux temporaires actifs : rejoindre <#${salon.id}> crée un vocal dans **${categorie.name}**.`,
				config.color
			));
		});
	},
};
