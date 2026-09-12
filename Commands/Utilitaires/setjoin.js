import db from '#core/db.js';
import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';

export const command = {
	name: 'setjoin',
	helpname: 'setjoin <#salon> <message> | off',
	description: 'Configure le message de bienvenue',
	help: "setjoin <#salon> <message>\nExemple : setjoin #bienvenue Bienvenue {user} sur {guild} !\nVariables disponibles : +variable. Désactiver : setjoin off.",
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const usage = () => send(message.channel, notice(
			`Usage : \`${config.prefix}setjoin <#salon> <message>\`\nExemple : \`${config.prefix}setjoin #bienvenue Bienvenue {user} sur {guild} !\`\n-# Variables : \`${config.prefix}variable\` · désactiver : \`${config.prefix}setjoin off\``,
			config.color
		));

		// Sans argument, l'ancienne version plantait sur args[1].toLowerCase().
		if (!args[0]) return usage();

		if (args[0].toLowerCase() === 'off') {
			return db.run('DELETE FROM joinsettings WHERE guildId = ?', [message.guild.id], (err) => {
				send(message.channel, notice(err ? "Le message de bienvenue n'a pas pu être désactivé." : 'Message de bienvenue désactivé.', config.color));
			});
		}

		const salon = message.guild.channels.cache.get(args[0].replace(/[<#>]/g, ''));
		const texte = args.slice(1).join(' ').trim();

		if (!salon?.isTextBased() || !texte) return usage();

		db.run('INSERT OR REPLACE INTO joinsettings (guildId, channel, message) VALUES (?, ?, ?)', [message.guild.id, salon.id, texte], (err) => {
			if (err) return send(message.channel, notice("Le message de bienvenue n'a pas pu être enregistré.", config.color));

			const apercu = texte
				.replace(/{user}/g, `<@${message.author.id}>`)
				.replace(/{user.name}/g, message.author.username)
				.replace(/{user.tag}/g, message.author.tag)
				.replace(/{user.id}/g, message.author.id)
				.replace(/{guild}/g, message.guild.name)
				.replace(/{guild.memberCount}/g, String(message.guild.memberCount));

			send(message.channel, notice(`Message de bienvenue configuré dans <#${salon.id}>.\n**Aperçu :**\n${apercu}`, config.color), { allowedMentions: { parse: [] } });
		});
	},
};
