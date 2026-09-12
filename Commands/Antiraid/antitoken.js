import db from '#core/db.js';
import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';
import { protections } from '#core/antiraid.js';

const JOURS_DEFAUT = 7;
const JOURS_MIN = 1;
const JOURS_MAX = 90;

export const command = {
	name: 'antitoken',
	helpname: 'antitoken [on/off] [jours]',
	description: 'Expulse les comptes Discord trop récents à leur arrivée',
	help: "antitoken [on/off] [jours]\nExpulse les comptes créés depuis moins de X jours, souvent utilisés pour les raids. Par défaut 7.\nSans argument, affiche l'état actuel.",
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const choix = args[0]?.toLowerCase();

		if (!['on', 'off'].includes(choix)) {
			const p = await protections(message.guild.id);
			return send(message.channel, notice(
				`**Antitoken** : ${p.antitoken ? `activé · comptes de moins de ${p.antitokenjours || JOURS_DEFAUT} jours expulsés` : 'désactivé'}\n` +
				`-# \`${config.prefix}antitoken on 7\` ou \`${config.prefix}antitoken off\``,
				config.color
			));
		}

		let jours = JOURS_DEFAUT;
		if (args[1]) {
			jours = parseInt(args[1], 10);
			if (!Number.isInteger(jours) || jours < JOURS_MIN || jours > JOURS_MAX) {
				return send(message.channel, notice(`Le nombre de jours doit être compris entre ${JOURS_MIN} et ${JOURS_MAX}.`, config.color));
			}
		}

		const actif = choix === 'on' ? 1 : 0;
		db.run(
			'INSERT INTO antiraid (guild, antitoken, antitokenjours) VALUES (?, ?, ?) ON CONFLICT(guild) DO UPDATE SET antitoken = excluded.antitoken, antitokenjours = excluded.antitokenjours',
			[message.guild.id, actif, jours],
			(err) => send(message.channel, notice(
				err ? "L'antitoken n'a pas pu être enregistré."
					: actif ? `**Antitoken** activé : les comptes de moins de ${jours} jour${jours > 1 ? 's' : ''} seront expulsés.` : '**Antitoken** désactivé.',
				config.color
			))
		);
	},
};
