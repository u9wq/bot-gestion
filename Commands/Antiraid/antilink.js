import db from '#core/db.js';
import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';
import { protections } from '#core/antiraid.js';

export const command = {
	name: 'antilink',
	helpname: 'antilink [on/off] [invite/all]',
	description: 'Supprime les liens envoyés par les membres non autorisés',
	help: "antilink [on/off] [invite/all]\n`invite` ne bloque que les invitations Discord, `all` tous les liens. Les GIF Tenor et Giphy restent permis.\nSans argument, affiche l'état actuel.",
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const choix = args[0]?.toLowerCase();

		if (!['on', 'off'].includes(choix)) {
			const p = await protections(message.guild.id);
			return send(message.channel, notice(
				`**Antilien** : ${p.antilink ? `activé (${p.type === 'invite' ? 'invitations seulement' : 'tous les liens'})` : 'désactivé'}\n` +
				`-# \`${config.prefix}antilink on all\`, \`${config.prefix}antilink on invite\` ou \`${config.prefix}antilink off\``,
				config.color
			));
		}

		const type = args[1]?.toLowerCase() || 'all';
		if (!['invite', 'all'].includes(type)) {
			return send(message.channel, notice('Le type doit être `invite` ou `all`.', config.color));
		}

		const actif = choix === 'on' ? 1 : 0;
		db.run(
			'INSERT INTO antiraid (guild, antilink, type) VALUES (?, ?, ?) ON CONFLICT(guild) DO UPDATE SET antilink = excluded.antilink, type = excluded.type',
			[message.guild.id, actif, type],
			(err) => {
				if (err) return send(message.channel, notice("L'antilien n'a pas pu être enregistré.", config.color));
				send(message.channel, notice(
					actif ? `**Antilien** activé : ${type === 'invite' ? 'invitations Discord bloquées' : 'tous les liens bloqués'}.` : '**Antilien** désactivé.',
					config.color
				));
			}
		);
	},
};
