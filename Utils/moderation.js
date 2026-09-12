import { EmbedBuilder } from 'discord.js';
import db from '#core/db.js';
import sendLog from '../Events/sendlog.js';
import { resolveColor } from '#core/ui.js';

/** Historique consulté par +sanction. */
export function enregistrerSanction(guildId, userId, raison) {
	return new Promise((resolve) => {
		db.run(
			'INSERT INTO sanctions (userId, raison, date, guild) VALUES (?, ?, ?, ?)',
			[userId, raison, new Date().toISOString(), guildId],
			(err) => {
				if (err) console.error('[SANCTION] enregistrement impossible :', err.message);
				resolve(!err);
			}
		);
	});
}

export function journaliser(guild, config, texte, type = 'modlog') {
	const embed = new EmbedBuilder()
		.setColor(resolveColor(config?.color))
		.setDescription(texte)
		.setTimestamp();
	sendLog(guild, embed, type);
}

const UNITES = { s: 1000, m: 60000, h: 3600000, d: 86400000, j: 86400000 };

/** « 10m », « 2h », « 1d » ou « 1j » en millisecondes, null sinon. */
export function lireDuree(texte) {
	const m = /^(\d+)(s|m|h|d|j)$/i.exec(String(texte ?? '').trim());
	return m ? parseInt(m[1], 10) * UNITES[m[2].toLowerCase()] : null;
}

export function dureeLisible(ms) {
	const tranches = [[86400000, 'j'], [3600000, 'h'], [60000, 'min'], [1000, 's']];
	for (const [taille, unite] of tranches) {
		if (ms >= taille && ms % taille === 0) return `${ms / taille} ${unite}`;
	}
	return `${Math.round(ms / 1000)} s`;
}

/*
 * Mute vocal temporaire.
 *
 * Discord n'a pas de mute vocal à durée : le bot doit le lever lui-même. Un
 * simple setTimeout était perdu à chaque redémarrage, et le membre restait
 * muet indéfiniment. L'échéance est donc gardée en base et replanifiée au
 * démarrage.
 */
const minuteurs = new Map();

export function planifierDemute(guild, userId, fin) {
	const cle = `${guild.id}:${userId}`;
	clearTimeout(minuteurs.get(cle));

	// setTimeout plafonne à ~24,8 jours ; au-delà on replanifie en chemin.
	const attente = Math.min(Math.max(fin - Date.now(), 0), 2 ** 31 - 1);

	minuteurs.set(cle, setTimeout(async () => {
		if (Date.now() < fin) return planifierDemute(guild, userId, fin);
		minuteurs.delete(cle);
		db.run('DELETE FROM vmutes WHERE guild = ? AND userId = ?', [guild.id, userId]);
		const membre = await guild.members.fetch(userId).catch(() => null);
		// Un membre hors vocal ne peut pas être démuté : il le sera à son retour
		// par Discord, qui ne garde le mute serveur que sur la connexion en cours.
		if (membre?.voice?.channel) await membre.voice.setMute(false, 'Fin du mute vocal').catch(() => { });
	}, attente));
}

export function memoriserVmute(guild, userId, fin) {
	db.run('INSERT OR REPLACE INTO vmutes (guild, userId, fin) VALUES (?, ?, ?)', [guild.id, userId, fin]);
	planifierDemute(guild, userId, fin);
}

export function annulerVmute(guild, userId) {
	const cle = `${guild.id}:${userId}`;
	clearTimeout(minuteurs.get(cle));
	minuteurs.delete(cle);
	db.run('DELETE FROM vmutes WHERE guild = ? AND userId = ?', [guild.id, userId]);
}

/** Appelé au démarrage. */
export function reprendreVmutes(client) {
	db.all('SELECT guild, userId, fin FROM vmutes', [], (err, rows) => {
		for (const row of rows || []) {
			const guild = client.guilds.cache.get(row.guild);
			if (guild) planifierDemute(guild, row.userId, row.fin);
		}
	});
}
