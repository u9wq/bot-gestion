import db from '#core/db.js';
import { denyIfNoPerm } from '#core/perms.js';
import { invaliderCacheSoutien } from '../../Events/presenceUpdate.js';
import { notice, send } from '#core/ui.js';
import { refusRoleAutomatique, roleCible } from '#core/cibles.js';

export const command = {
	name: 'soutien',
	helpname: 'soutien <@rôle> <texte> | off',
	description: 'Donne un rôle aux membres qui affichent un texte dans leur statut',
	help: "soutien <@rôle> <texte>\nExemple : soutien @Soutien discord.gg/monserveur\nLe rôle est donné tant que le statut personnalisé contient le texte, et retiré sinon. Désactiver : soutien off.",
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const choix = args[0]?.toLowerCase();

		if (choix === 'off' || choix === 'clear') {
			invaliderCacheSoutien(message.guild.id);
			return db.run('DELETE FROM soutien WHERE guild = ?', [message.guild.id], (err) => {
				send(message.channel, notice(err ? "Le soutien n'a pas pu être désactivé." : 'Soutien désactivé.', config.color));
			});
		}

		const role = roleCible(message, args[0]);
		const texte = args.slice(1).join(' ').trim();

		// Sans rôle, l'ancienne version plantait sur role.id.
		if (!role || !texte) {
			const actuel = await new Promise((resolve) => db.get('SELECT id, texte FROM soutien WHERE guild = ?', [message.guild.id], (err, row) => resolve(row)));
			return send(message.channel, notice(
				(actuel ? `Actuellement : <@&${actuel.id}> pour le texte \`${actuel.texte}\`\n` : '') +
				`Usage : \`${config.prefix}soutien <@rôle> <texte>\` ou \`${config.prefix}soutien off\``,
				config.color
			), { allowedMentions: { parse: [] } });
		}

		const refus = await refusRoleAutomatique(message, role, config);
		if (refus) return send(message.channel, notice(refus, config.color), { allowedMentions: { parse: [] } });

		db.run('INSERT OR REPLACE INTO soutien (guild, id, texte) VALUES (?, ?, ?)', [message.guild.id, role.id, texte], (err) => {
			invaliderCacheSoutien(message.guild.id);
			send(message.channel, notice(
				err ? "Le soutien n'a pas pu être enregistré." : `Les membres dont le statut contient \`${texte}\` recevront ${role}.`,
				config.color
			), { allowedMentions: { parse: [] } });
		});
	},
};
