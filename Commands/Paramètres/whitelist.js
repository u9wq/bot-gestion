import db from '#core/db.js';
import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';
import { utilisateurCible } from '#core/cibles.js';
import { vuePage } from '#core/pages.js';
import { listePersonnes } from './owner.js';

listePersonnes('whitelist', 'whitelist', 'Whitelist');

export const command = {
	name: 'whitelist',
	helpname: 'whitelist [mention/id]',
	aliases: ['wl'],
	description: "Donne à un membre toutes les commandes du bot, ou affiche la whitelist",
	help: "whitelist [mention/id]\nUn membre whitelisté n'est jamais sanctionné par l'antiraid et peut utiliser toutes les commandes du bot, comme un owner : n'ajoute que des personnes de confiance. Sans argument, affiche la liste. Retirer : +unwhitelist.",
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		if (!args[0]) {
			const vue = await vuePage('whitelist', { guild: message.guild, arg: '-', config, auteur: message.author.id });
			if (!vue) return send(message.channel, notice(`La whitelist est vide. Ajouter : \`${config.prefix}whitelist <mention/id>\``, config.color));
			return message.reply({ ...vue, allowedMentions: { repliedUser: false, parse: [] } });
		}

		const utilisateur = await utilisateurCible(message, args[0]);
		if (!utilisateur) {
			return send(message.channel, notice(`Usage : \`${config.prefix}whitelist <mention/id>\``, config.color));
		}

		db.run('INSERT OR IGNORE INTO whitelist (id) VALUES (?)', [utilisateur.id], function (err) {
			if (err) return send(message.channel, notice("L'ajout n'a pas pu être enregistré.", config.color));
			send(message.channel, notice(
				this.changes === 0
					? `<@${utilisateur.id}> est déjà dans la whitelist.`
					: `<@${utilisateur.id}> a été ajouté à la whitelist : l'antiraid ne le sanctionne plus et il peut utiliser toutes les commandes du bot.\n-# Retirer : \`${config.prefix}unwhitelist <mention/id>\``,
				config.color
			), { allowedMentions: { parse: [] } });
		});
	},
};
