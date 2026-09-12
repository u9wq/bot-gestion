import { EmbedBuilder } from "discord.js";
import db from "#core/db.js";
import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';

export const command = {
	name: 'ticketsuboption',
	helpname: 'ticketsuboption',
	description: "Permet de gérer les sous-catégories d'une catégorie de ticket (menu affiché uniquement à l'utilisateur après son choix de catégorie)",
	help: 'ticketsuboption add <parentId> <label> [@role...] | remove <id> | list <parentId> | setroles <id> [@role...] | setlabel <id> <label>',
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const sub = args[0]?.toLowerCase();
		const roleIds = message.mentions.roles.map(r => r.id);

		const getParent = (parentId) => new Promise((resolve, reject) => {
			db.get('SELECT * FROM ticketoptions WHERE id = ? AND guild = ?', [parentId, message.guild.id], (err, row) => {
				if (err) reject(err);
				resolve(row);
			});
		});

		if (sub === 'add') {
			const parentId = parseInt(args[1]);
			const label = args.slice(2).join(' ').replace(/<@&\d+>/g, '').trim();
			if (!parentId || !label) {
				return send(message.channel, notice(`Utilisation : \`${config.prefix}ticketsuboption add <parentId> <label> [@role...]\`. Voir \`${config.prefix}ticketoption list\` pour les ID de catégorie. Les rôles sont optionnels.`, config.color));
			}

			const parent = await getParent(parentId).catch(() => null);
			if (!parent) return send(message.channel, notice('Catégorie parente introuvable.', config.color));

			db.run('INSERT INTO ticketsuboptions (guild, parentId, label, roles) VALUES (?, ?, ?, ?)',
				[message.guild.id, parentId, label, roleIds.join(',')],
				function (err) {
					if (err) { console.error(err); return send(message.channel, notice('Erreur lors de la création.', config.color)); }
					send(message.channel, notice(`Sous-catégorie **${label}** créée sous **${parent.label}** (ID: \`${this.lastID}\`)${roleIds.length ? ` avec ${roleIds.length} rôle(s) ping automatique(s)` : ' sans rôle ping'}.`, config.color));
				});
			return;
		}

		if (sub === 'remove') {
			const id = parseInt(args[1]);
			if (!id) return send(message.channel, notice(`Indique l'ID de la sous-catégorie. Voir \`${config.prefix}ticketsuboption list <parentId>\`.`, config.color));
			db.run('DELETE FROM ticketsuboptions WHERE id = ? AND guild = ?', [id, message.guild.id], function (err) {
				if (err) return send(message.channel, notice('Erreur.', config.color));
				if (this.changes === 0) return send(message.channel, notice('Sous-catégorie introuvable.', config.color));
				send(message.channel, notice('Sous-catégorie supprimée.', config.color));
			});
			return;
		}

		if (sub === 'list') {
			const parentId = parseInt(args[1]);
			if (!parentId) return send(message.channel, notice(`Utilisation : \`${config.prefix}ticketsuboption list <parentId>\`.`, config.color));

			const parent = await getParent(parentId).catch(() => null);
			if (!parent) return send(message.channel, notice('Catégorie parente introuvable.', config.color));

			db.all('SELECT * FROM ticketsuboptions WHERE guild = ? AND parentId = ?', [message.guild.id, parentId], (err, rows) => {
				if (err || !rows || rows.length === 0) {
					return send(message.channel, notice(`Aucune sous-catégorie configurée pour **${parent.label}**. Utilise \`${config.prefix}ticketsuboption add ${parentId} <label>\`.`, config.color));
				}
				const embed = new EmbedBuilder()
					.setTitle(`Sous-catégories — ${parent.label}`)
					.setColor(config.color)
					.setDescription(rows.map(r => {
						const roles = r.roles ? r.roles.split(',').filter(Boolean).map(id => `<@&${id}>`).join(', ') : 'Aucun';
						return `**ID \`${r.id}\`** — ${r.label}\nRôles ping automatique : ${roles}`;
					}).join('\n\n'));
				message.reply({ embeds: [embed], allowedMentions: { repliedUser: false, parse: [] } });
			});
			return;
		}

		if (sub === 'setroles') {
			const id = parseInt(args[1]);
			if (!id) return send(message.channel, notice(`Indique l'ID de la sous-catégorie. Voir \`${config.prefix}ticketsuboption list <parentId>\`.`, config.color));
			db.run('UPDATE ticketsuboptions SET roles = ? WHERE id = ? AND guild = ?', [roleIds.join(','), id, message.guild.id], function (err) {
				if (err) return send(message.channel, notice('Erreur.', config.color));
				if (this.changes === 0) return send(message.channel, notice('Sous-catégorie introuvable.', config.color));
				send(message.channel, notice(roleIds.length ? `Rôles ping automatique mis à jour (${roleIds.length}).` : 'Rôles ping automatique retirés de cette sous-catégorie.', config.color));
			});
			return;
		}

		if (sub === 'setlabel') {
			const id = parseInt(args[1]);
			const label = args.slice(2).join(' ').replace(/<@&\d+>/g, '').trim();
			if (!id || !label) return send(message.channel, notice(`Utilisation : \`${config.prefix}ticketsuboption setlabel <id> <label>\``, config.color));
			db.run('UPDATE ticketsuboptions SET label = ? WHERE id = ? AND guild = ?', [label, id, message.guild.id], function (err) {
				if (err) return send(message.channel, notice('Erreur.', config.color));
				if (this.changes === 0) return send(message.channel, notice('Sous-catégorie introuvable.', config.color));
				send(message.channel, notice(`Label mis à jour : **${label}**`, config.color));
			});
			return;
		}

		const p = config.prefix;
		send(message.channel, notice([
			'**Sous-choix de tickets**',
			`Après avoir choisi une catégorie, le membre voit un second menu avec ses sous-choix.`,
			`\`${p}ticketsuboption add <id parent> <nom> [@rôles]\` crée un sous-choix`,
			`\`${p}ticketsuboption list <id parent>\` affiche les sous-choix et leur ID`,
			`\`${p}ticketsuboption setlabel <id> <nom>\` renomme`,
			`\`${p}ticketsuboption setroles <id> [@rôles]\` change les rôles mentionnés`,
			`\`${p}ticketsuboption remove <id>\` supprime`,
			`-# ID des catégories parentes : \`${p}ticketoption list\`.`
		].join('\n'), config.color));
	},
};