import { EmbedBuilder } from "discord.js";
import db from "#core/db.js";
import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';

export const command = {
	name: 'ticketoption',
	helpname: 'ticketoption',
	description: "Permet de gérer les catégories de ticket (rôles ping automatiques inclus)",
	help: 'ticketoption add <label> [@role...] | remove <id> | list | setroles <id> [@role...] | setlabel <id> <label>',
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const sub = args[0]?.toLowerCase();
		const roleIds = message.mentions.roles.map(r => r.id);

		if (sub === 'add') {
			const label = args.slice(1).join(' ').replace(/<@&\d+>/g, '').trim();
			if (!label) {
				return send(message.channel, notice(`Indique un label. Exemple : \`${config.prefix}ticketoption add Buy Shop @RoleStaff\`. Les rôles sont optionnels.`, config.color));
			}
			db.run('INSERT INTO ticketoptions (guild, label, roles) VALUES (?, ?, ?)',
				[message.guild.id, label, roleIds.join(',')],
				function (err) {
					if (err) { console.error(err); return send(message.channel, notice('Erreur lors de la création.', config.color)); }
					send(message.channel, notice(`Catégorie **${label}** créée (ID: \`${this.lastID}\`)${roleIds.length ? ` avec ${roleIds.length} rôle(s) ping automatique(s)` : ' sans rôle ping'}.`, config.color));
				});
			return;
		}

		if (sub === 'remove') {
			const id = parseInt(args[1]);
			if (!id) return send(message.channel, notice(`Indique l'ID de la catégorie. Voir \`${config.prefix}ticketoption list\`.`, config.color));
			db.run('DELETE FROM ticketoptions WHERE id = ? AND guild = ?', [id, message.guild.id], function (err) {
				if (err) return send(message.channel, notice('Erreur.', config.color));
				if (this.changes === 0) return send(message.channel, notice('Catégorie introuvable.', config.color));
				db.run('DELETE FROM ticketsuboptions WHERE parentId = ? AND guild = ?', [id, message.guild.id]);
				send(message.channel, notice('Catégorie supprimée (ainsi que ses éventuelles sous-catégories).', config.color));
			});
			return;
		}

		if (sub === 'list') {
			db.all('SELECT * FROM ticketoptions WHERE guild = ?', [message.guild.id], (err, rows) => {
				if (err || !rows || rows.length === 0) {
					return send(message.channel, notice(`Aucune catégorie de ticket configurée. Utilise \`${config.prefix}ticketoption add <label>\`.`, config.color));
				}
				db.all('SELECT parentId, COUNT(*) as count FROM ticketsuboptions WHERE guild = ? GROUP BY parentId', [message.guild.id], (err2, subRows) => {
					const subCounts = {};
					(subRows || []).forEach(r => { subCounts[r.parentId] = r.count; });

					const embed = new EmbedBuilder()
						.setTitle('Catégories de ticket')
						.setColor(config.color)
						.setDescription(rows.map(r => {
							const roles = r.roles ? r.roles.split(',').filter(Boolean).map(id => `<@&${id}>`).join(', ') : 'Aucun';
							const subInfo = subCounts[r.id] ? ` *(${subCounts[r.id]} sous-catégorie(s), voir \`${config.prefix}ticketsuboption list ${r.id}\`)*` : '';
							return `**ID \`${r.id}\`** — ${r.label}${subInfo}\nRôles ping automatique : ${roles}`;
						}).join('\n\n'));
					message.reply({ embeds: [embed], allowedMentions: { repliedUser: false, parse: [] } });
				});
			});
			return;
		}

		if (sub === 'setroles') {
			const id = parseInt(args[1]);
			if (!id) return send(message.channel, notice(`Indique l'ID de la catégorie. Voir \`${config.prefix}ticketoption list\`.`, config.color));
			db.run('UPDATE ticketoptions SET roles = ? WHERE id = ? AND guild = ?', [roleIds.join(','), id, message.guild.id], function (err) {
				if (err) return send(message.channel, notice('Erreur.', config.color));
				if (this.changes === 0) return send(message.channel, notice('Catégorie introuvable.', config.color));
				send(message.channel, notice(roleIds.length ? `Rôles ping automatique mis à jour (${roleIds.length}).` : 'Rôles ping automatique retirés de cette catégorie.', config.color));
			});
			return;
		}

		if (sub === 'setlabel') {
			const id = parseInt(args[1]);
			const label = args.slice(2).join(' ').replace(/<@&\d+>/g, '').trim();
			if (!id || !label) return send(message.channel, notice(`Utilisation : \`${config.prefix}ticketoption setlabel <id> <label>\``, config.color));
			db.run('UPDATE ticketoptions SET label = ? WHERE id = ? AND guild = ?', [label, id, message.guild.id], function (err) {
				if (err) return send(message.channel, notice('Erreur.', config.color));
				if (this.changes === 0) return send(message.channel, notice('Catégorie introuvable.', config.color));
				send(message.channel, notice(`Label mis à jour : **${label}**`, config.color));
			});
			return;
		}

		const p = config.prefix;
		send(message.channel, notice([
			'**Choix du menu de tickets**',
			`\`${p}ticketoption add <nom> [@rôles]\` crée un choix, les rôles sont mentionnés à l'ouverture`,
			`\`${p}ticketoption list\` affiche les choix et leur ID`,
			`\`${p}ticketoption setlabel <id> <nom>\` renomme un choix`,
			`\`${p}ticketoption setroles <id> [@rôles]\` change les rôles mentionnés`,
			`\`${p}ticketoption remove <id>\` supprime un choix`,
			`-# Republie ensuite le panneau avec \`${p}ticket\`.`
		].join('\n'), config.color));
	},
};