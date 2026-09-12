import db from '#core/db.js';
import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';
import { protections } from '#core/antiraid.js';

const UNITES = { s: 1000, m: 60000, h: 3600000, d: 86400000 };

function duree(texte) {
	const m = /^(\d+)(s|m|h|d)$/i.exec(texte || '');
	return m ? parseInt(m[1], 10) * UNITES[m[2].toLowerCase()] : null;
}

function lisible(ms) {
	if (ms % 3600000 === 0) return `${ms / 3600000} h`;
	if (ms % 60000 === 0) return `${ms / 60000} min`;
	return `${Math.round(ms / 1000)} s`;
}

export const command = {
	name: 'antispam',
	helpname: 'antispam [on/off] [messages] [période] [durée]',
	description: 'Sanctionne les membres qui envoient trop de messages trop vite',
	help: "antispam [on/off] [messages] [période] [durée du timeout]\nExemple : antispam on 5 10s 1m → 5 messages en 10 secondes, exclu 1 minute.\nPar défaut : 3 messages en 10 s, 1 min. Sans argument, affiche l'état actuel.",
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const choix = args[0]?.toLowerCase();

		if (!['on', 'off'].includes(choix)) {
			const p = await protections(message.guild.id);
			const fenetre = p.sous >= 1000 ? p.sous : (p.sous || 10) * 1000;
			const etat = p.antispam
				? `**Antispam** : activé · ${p.nombremessage || 3} messages en ${lisible(fenetre)}, exclusion ${lisible(p.timeout || 60000)}`
				: '**Antispam** : désactivé';
			return send(message.channel, notice(
				`${etat}\n-# \`${config.prefix}antispam on 5 10s 1m\` ou \`${config.prefix}antispam off\``,
				config.color
			));
		}

		if (choix === 'off') {
			return db.run(
				'INSERT INTO antiraid (guild, antispam) VALUES (?, 0) ON CONFLICT(guild) DO UPDATE SET antispam = 0',
				[message.guild.id],
				(err) => send(message.channel, notice(err ? "L'antispam n'a pas pu être désactivé." : '**Antispam** désactivé.', config.color))
			);
		}

		const nombre = args[1] ? parseInt(args[1], 10) : 3;
		const fenetre = args[2] ? duree(args[2]) : 10000;
		const exclusion = args[3] ? duree(args[3]) : 60000;

		if (!Number.isInteger(nombre) || nombre < 2 || nombre > 50) {
			return send(message.channel, notice('Le nombre de messages doit être compris entre 2 et 50.', config.color));
		}
		if (!fenetre || !exclusion) {
			return send(message.channel, notice('Durée invalide. Exemples : `10s`, `5m`, `1h`.', config.color));
		}
		if (exclusion > 28 * 86400000) {
			return send(message.channel, notice("L'exclusion ne peut pas dépasser 28 jours.", config.color));
		}

		db.run(
			`INSERT INTO antiraid (guild, antispam, nombremessage, sous, timeout) VALUES (?, 1, ?, ?, ?)
			 ON CONFLICT(guild) DO UPDATE SET antispam = 1, nombremessage = excluded.nombremessage, sous = excluded.sous, timeout = excluded.timeout`,
			[message.guild.id, nombre, fenetre, exclusion],
			(err) => send(message.channel, notice(
				err ? "L'antispam n'a pas pu être enregistré." : `**Antispam** activé : ${nombre} messages en ${lisible(fenetre)}, exclusion ${lisible(exclusion)}.`,
				config.color
			))
		);
	},
};
