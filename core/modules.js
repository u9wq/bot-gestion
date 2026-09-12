import path from 'node:path';
import config, { RACINE } from '#core/config.js';

/**
 * Catalogue des modules vendables.
 *
 * Trois raisons pour un catalogue explicite plutôt qu'une dérivation
 * automatique depuis les noms de dossiers :
 *  - deux dossiers sont accentués (Modérations, Paramètres) ; dériver une clé
 *    technique d'un nom accentué expose aux écarts de normalisation NFC/NFD
 *    entre un poste Windows et un hôte Linux ;
 *  - trois modules ne coïncident pas avec un dossier (giveaways est éclaté
 *    dans Utilitaires, tickets.paypal est un sous-ensemble de Contact,
 *    core regroupe deux dossiers) ;
 *  - la liste des modules est un levier commercial : elle doit se lire d'un
 *    coup d'oeil, pas se deviner depuis l'arborescence.
 *
 * L'ordre de déclaration est celui d'affichage dans +help.
 */
const CATALOGUE = {
	core: {
		libelle: 'Base',
		dossiers: ['Informations', 'Paramètres'],
		obligatoire: true,
		description: 'Aide, configuration, permissions. Non désactivable.'
	},
	utilitaires: {
		libelle: 'Utilitaires',
		dossiers: ['Utilitaires'],
		description: 'Confessions, suggestions, autorole, vocaux temporaires, stats, snipe, embed.'
	},
	moderation: {
		libelle: 'Modérations',
		dossiers: ['Modérations'],
		description: 'Ban, kick, mute, warn, clear, lock, sanctions.'
	},
	'gestion-bot': {
		libelle: 'Gestions',
		dossiers: ['Gestions'],
		description: "Identité du bot : nom, avatar, activité, présence."
	},
	antiraid: {
		libelle: 'Antiraid',
		dossiers: ['Antiraid'],
		description: '13 protections, captcha de vérification, tableau de bord protect.'
	},
	logs: {
		libelle: 'Logs',
		dossiers: ['Logs'],
		description: '8 flux de journalisation séparés + installation en une commande.'
	},
	tickets: {
		libelle: 'Contact',
		dossiers: ['Contact'],
		description: 'Tickets à catégories et sous-catégories.'
	},
	'tickets.paypal': {
		libelle: null,
		dossiers: [],
		fichiers: ['Contact/ppl.js', 'Contact/pplconfig.js'],
		parent: 'tickets',
		description: 'Liens PayPal par vendeur dans les tickets.'
	},
	giveaways: {
		libelle: null,
		dossiers: [],
		fichiers: [
			'Utilitaires/gstart.js',
			'Utilitaires/gend.js',
			'Utilitaires/greroll.js',
			'Utilitaires/topinvite.js',
			'Utilitaires/resetinvites.js'
		],
		description: 'Giveaways et classement des invitations.'
	},
	jeux: {
		libelle: 'Jeux',
		dossiers: ['Jeux'],
		description: 'Snake.'
	}
};

/**
 * Ordre d'affichage des catégories dans +help.
 * Séparé de l'ordre du catalogue : core couvre deux dossiers qui s'affichent
 * en dernier, et on veut conserver l'ordre historique du menu d'aide.
 */
const ORDRE_DOSSIERS = [
	'Utilitaires',
	'Modérations',
	'Gestions',
	'Antiraid',
	'Logs',
	'Contact',
	'Jeux',
	'Paramètres',
	'Informations'
];

/** Modules livrés par défaut quand rien n'est précisé (= tout). */
const TOUS = Object.keys(CATALOGUE);

/**
 * Index fichier -> module, construit une fois au chargement.
 * Les clés sont normalisées en NFC et en séparateurs POSIX pour que la même
 * entrée fonctionne sous Windows et sous Linux.
 */
const PAR_FICHIER = new Map();
const PAR_DOSSIER = new Map();

for (const [cle, entree] of Object.entries(CATALOGUE)) {
	for (const dossier of entree.dossiers ?? []) {
		PAR_DOSSIER.set(normaliser(dossier), cle);
	}
	for (const fichier of entree.fichiers ?? []) {
		PAR_FICHIER.set(normaliser(fichier), cle);
	}
}

function normaliser(valeur) {
	return valeur.split(path.sep).join('/').normalize('NFC');
}

/**
 * Ferme transitivement les dépendances (un sous-module entraîne son parent)
 * et force les modules obligatoires. Retourne toujours une liste valide.
 */
export function resoudre(liste) {
	if (!Array.isArray(liste) || liste.length === 0) return [...TOUS];

	const actifs = new Set();
	const inconnus = [];

	for (const brut of liste) {
		const cle = String(brut).trim().toLowerCase();
		if (!cle) continue;
		if (!CATALOGUE[cle]) {
			inconnus.push(cle);
			continue;
		}
		actifs.add(cle);
	}

	// Un sous-module sans son parent n'a aucun sens : on remonte la chaîne.
	let ajout = true;
	while (ajout) {
		ajout = false;
		for (const cle of [...actifs]) {
			const parent = CATALOGUE[cle].parent;
			if (parent && !actifs.has(parent)) {
				actifs.add(parent);
				ajout = true;
			}
		}
	}

	for (const [cle, entree] of Object.entries(CATALOGUE)) {
		if (entree.obligatoire) actifs.add(cle);
	}

	if (inconnus.length) {
		console.warn(`[MODULES] clés inconnues ignorées : ${inconnus.join(', ')}`);
	}

	return TOUS.filter((cle) => actifs.has(cle));
}

const ACTIFS = new Set(resoudre(config.modules));

/** Un module est-il livré sur cette instance ? */
export function estActif(cle) {
	return ACTIFS.has(cle);
}

/** Liste ordonnée des modules actifs. */
export function modulesActifs() {
	return TOUS.filter((cle) => ACTIFS.has(cle));
}

/** Dossiers de commandes livrés, dans l'ordre d'affichage de +help. */
export function libellesActifs() {
	const livres = new Set(
		modulesActifs().flatMap((cle) => CATALOGUE[cle].dossiers ?? [])
	);
	const connus = ORDRE_DOSSIERS.filter((d) => livres.has(d));
	// Un dossier ajouté au catalogue sans être classé reste visible, en fin de liste.
	const restants = [...livres].filter((d) => !ORDRE_DOSSIERS.includes(d));
	return [...connus, ...restants];
}

/**
 * Nom du dossier (= catégorie affichée dans +help) d'un fichier de commande.
 * Renvoie null hors de Commands/.
 */
export function categoriePour(cheminAbsolu) {
	const segments = normaliser(path.relative(RACINE, cheminAbsolu)).split('/');
	if (segments[0] !== 'Commands' || segments.length < 3) return null;
	return segments[1];
}

/** Catalogue complet, pour le script de provisioning et +config. */
export function catalogue() {
	return CATALOGUE;
}

/**
 * À quel module appartient ce fichier de commande ?
 * Renvoie null si le fichier n'est rattaché à rien de connu.
 */
export function modulePour(cheminAbsolu) {
	const relatif = normaliser(path.relative(RACINE, cheminAbsolu));
	const segments = relatif.split('/');

	// Commands/<Dossier>/<fichier>.js  ou  SlashCommands/<fichier>.js
	if (segments[0] === 'SlashCommands') return PAR_DOSSIER.get('Utilitaires') ?? null;
	if (segments[0] !== 'Commands' || segments.length < 3) return null;

	const interne = segments.slice(1).join('/');

	// Un fichier explicitement rattaché l'emporte sur son dossier.
	if (PAR_FICHIER.has(interne)) return PAR_FICHIER.get(interne);

	return PAR_DOSSIER.get(segments[1]) ?? null;
}

/**
 * Ce fichier de commande doit-il être chargé ?
 * Un fichier non rattaché est chargé : une commande ajoutée dans un nouveau
 * dossier ne doit pas disparaître silencieusement.
 */
export function cheminAutorise(cheminAbsolu) {
	const cle = modulePour(cheminAbsolu);
	return cle === null ? true : ACTIFS.has(cle);
}

/** Trace de démarrage, pour diagnostiquer une instance à distance. */
export function resumerModules() {
	const inactifs = TOUS.filter((cle) => !ACTIFS.has(cle));
	console.log(`[MODULES] actifs : ${modulesActifs().join(', ')}`);
	if (inactifs.length) console.log(`[MODULES] inactifs : ${inactifs.join(', ')}`);
}
