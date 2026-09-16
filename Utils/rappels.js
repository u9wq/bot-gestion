import db from '#core/db.js';
import { notice, send } from '#core/ui.js';
import config from '#core/config.js';

/**
 * Rappels programmés.
 *
 * Un rappel peut tomber dans plusieurs mois : il est donc gardé en base et
 * replanifié à chaque démarrage, jamais confié à un simple minuteur qui
 * disparaîtrait au premier redémarrage. Un rappel dont l'heure est passée
 * pendant que le bot était arrêté part dès le retour, avec une mention du
 * retard.
 */

const minuteurs = new Map();

// setTimeout ne tient pas au-delà de ~24,8 jours : on se réveille en chemin.
const ATTENTE_MAX = 2 ** 31 - 1;

const UNITES = [
	{ motif: /^(ans?|a|y)$/i, annees: 1 },
	{ motif: /^(mois|mo)$/i, mois: 1 },
	{ motif: /^(sem|w)$/i, ms: 7 * 86400000 },
	{ motif: /^(j|d)$/i, ms: 86400000 },
	{ motif: /^h$/i, ms: 3600000 },
	{ motif: /^(min|m)$/i, ms: 60000 },
	{ motif: /^(sec|s)$/i, ms: 1000 }
];

/**
 * « 3j », « 2mois », « 1an6mois », « 1sem2j12h »… en date d'échéance.
 * Les mois et les années suivent le calendrier : un rappel à « 1mois » posé
 * le 15 tombe le 15 du mois suivant, pas trente jours plus tard.
 * Renvoie null si le texte n'est pas une durée.
 */
export function lireEcheance(texte, depuis = Date.now()) {
	const brut = String(texte ?? '').trim().toLowerCase();
	const morceaux = [...brut.matchAll(/(\d+)\s*(mois|mo|ans|an|sem|min|sec|[aywdjhms])/g)];
	if (morceaux.length === 0 || morceaux.map((m) => m[0]).join('') !== brut.replace(/\s+/g, '')) return null;

	const date = new Date(depuis);
	let ms = 0;

	for (const [, nombre, unite] of morceaux) {
		const n = parseInt(nombre, 10);
		const regle = UNITES.find((u) => u.motif.test(unite));
		if (!regle) return null;
		if (regle.annees) ajouterMois(date, n * 12);
		else if (regle.mois) ajouterMois(date, n);
		else ms += n * regle.ms;
	}

	return date.getTime() + ms;
}

/** Ajoute des mois sans déborder : le 31 janvier + 1 mois donne le 28 ou 29 février. */
function ajouterMois(date, mois) {
	const jour = date.getDate();
	date.setDate(1);
	date.setMonth(date.getMonth() + mois);
	const dernier = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
	date.setDate(Math.min(jour, dernier));
}

export function creerRappel({ guild, channel, userId, message, fin }) {
	return new Promise((resolve, reject) => {
		db.run(
			'INSERT INTO rappels (guild, channel, userId, message, cree, fin) VALUES (?, ?, ?, ?, ?, ?)',
			[guild, channel, userId, message, Date.now(), fin],
			function (err) {
				if (err) return reject(err);
				resolve({ id: this.lastID, guild, channel, userId, message, cree: Date.now(), fin });
			}
		);
	});
}

export function listerRappels(guildId, userId) {
	return new Promise((resolve) => {
		const [sql, params] = userId
			? ['SELECT * FROM rappels WHERE guild = ? AND userId = ? ORDER BY fin', [guildId, userId]]
			: ['SELECT * FROM rappels WHERE guild = ? ORDER BY fin', [guildId]];
		db.all(sql, params, (err, rows) => resolve(err ? [] : rows));
	});
}

export function lireRappel(id) {
	return new Promise((resolve) => db.get('SELECT * FROM rappels WHERE id = ?', [id], (err, row) => resolve(err ? null : row)));
}

export function supprimerRappel(id) {
	clearTimeout(minuteurs.get(id));
	minuteurs.delete(id);
	return new Promise((resolve) => db.run('DELETE FROM rappels WHERE id = ?', [id], function () { resolve(this?.changes > 0); }));
}

export function planifier(client, rappel) {
	clearTimeout(minuteurs.get(rappel.id));
	const attente = Math.min(Math.max(rappel.fin - Date.now(), 0), ATTENTE_MAX);

	minuteurs.set(rappel.id, setTimeout(() => {
		if (Date.now() < rappel.fin) return planifier(client, rappel);
		declencher(client, rappel).catch((error) => console.error(`[RAPPEL] n°${rappel.id} :`, error.message));
	}, attente));
}

async function declencher(client, rappel) {
	minuteurs.delete(rappel.id);

	// Toujours relu en base : il a pu être supprimé entre-temps.
	const actuel = await lireRappel(rappel.id);
	if (!actuel) return;

	const retard = Date.now() - actuel.fin > 60000;

	const texte = [
		`<@${actuel.userId}> **Rappel**`,
		actuel.message || null,
		`-# Programmé <t:${Math.floor(actuel.cree / 1000)}:R>${retard ? ' · envoyé en retard, le bot était hors ligne à l\'heure prévue' : ''}`
	].filter(Boolean).join('\n');

	const conteneur = notice(texte, config.color);
	// Seule la personne concernée est notifiée : un @everyone glissé dans le
	// message du rappel ne doit notifier personne.
	const mentions = { allowedMentions: { users: [actuel.userId] } };

	const salon = await client.channels.fetch(actuel.channel).catch(() => null);
	let envoye = salon ? await send(salon, conteneur, mentions).catch(() => null) : null;

	// Salon supprimé ou devenu inaccessible : le rappel part en privé plutôt
	// que d'être perdu.
	if (!envoye) {
		const utilisateur = await client.users.fetch(actuel.userId).catch(() => null);
		envoye = utilisateur ? await send(utilisateur, conteneur).catch(() => null) : null;
	}

	await supprimerRappel(actuel.id);
}

/** Appelé au démarrage. */
export function reprendreRappels(client) {
	db.all('SELECT * FROM rappels', [], (err, rows) => {
		for (const rappel of rows || []) planifier(client, rappel);
		if (rows?.length) console.log(`[RAPPEL] ${rows.length} rappel${rows.length > 1 ? 's' : ''} replanifié${rows.length > 1 ? 's' : ''}`);
	});
}
