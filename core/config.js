import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Chargeur de configuration.
 *
 * Trois rôles :
 *  - lire config.json sans `import ... with { type: 'json' }`, qui exige Node 20.10
 *    et empêche le bot de démarrer sur les images Node 18 courantes ;
 *  - créer config.json au premier lancement à partir des variables du panneau
 *    d'hébergement, pour qu'un client n'ait aucun fichier à écrire à la main ;
 *  - refuser de démarrer avec un message clair si l'essentiel manque, plutôt que
 *    de planter sur une erreur incompréhensible.
 *
 * Les chemins sont résolus depuis ce fichier, jamais depuis le dossier de
 * lancement : la commande de démarrage du panneau n'a donc aucune importance.
 */

export const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const CHEMIN_CONFIG = path.join(RACINE, 'config.json');

/**
 * Version du produit, lue depuis package.json.
 * Affichée au démarrage et dans +config : sans elle, tout support à distance
 * commence par « quelle version tournez-vous ? » sans moyen de répondre.
 */
export const VERSION = (() => {
	try {
		const brut = fs.readFileSync(path.join(RACINE, 'package.json'), 'utf8');
		return JSON.parse(brut).version || 'inconnue';
	} catch {
		return 'inconnue';
	}
})();

export const DEFAUTS = {
	prefix: '+',
	color: '#ED4245',
	owners: [],
	guildId: '',
	titre: 'Tickets',
	description: 'Sélectionne une catégorie ci-dessous pour ouvrir un ticket.',
	tfooter: '',
	ticketBanner: '',
	vouchBanner: '',
	ticketColor: '',
	vouchColor: '',
	confessColor: '',
	suggestColor: '',
	sanctionColor: '',
	dmOnSanction: true,

	// Textes des panneaux publics. Les valeurs par defaut reprennent mot pour mot
	// ce qui etait fige dans le code : une installation existante ne bouge pas.
	confessTitre: 'Confessions',
	confessDescription: 'Clique sur le bouton ci-dessous pour envoyer une confession anonyme.',
	confessBouton: 'Se confesser',
	suggestTitre: 'Suggestions',
	suggestDescription: 'Clique sur le bouton ci-dessous pour proposer une idée.',
	suggestBouton: 'Faire une suggestion',
	ticketOuvertTexte: 'Expliquez votre problème, un membre du staff va vous répondre.',
	ticketBoutonFermer: 'Fermer le ticket',
	captchaBouton: 'Se vérifier',
	vouchTitre: 'Avis',

	// Titres des cartes publiees, distincts des titres de panneau : le panneau
	// s'appelle « Confessions » au pluriel, la carte « Confession #12 ».
	confessCarteTitre: 'Confession',
	suggestCarteTitre: 'Suggestion',

	// Menus de selection des tickets.
	ticketMenuPlaceholder: 'Sélectionne une catégorie',
	ticketSousMenuPlaceholder: 'Sélectionne une sous-catégorie',
	ticketSousMenuTexte: 'Sélectionnez une sous-catégorie pour votre ticket.',

	// Delai minimal entre deux avis d'un meme membre, en heures. 0 desactive.
	vouchDelai: 12,
	ctitre: 'Vérification',
	cdescription: 'Clique sur le bouton pour accéder au serveur.',
	// Vide = suit `color`, comme ticketColor et les autres. Une valeur concrete
	// ici figerait le captcha et le rendrait insensible a +setcolor.
	ccolor: '',
	cimage: '',
	cemoji: '',

	// Modules livrés sur cette instance. null = tous, pour que les config.json
	// existants continuent de fonctionner sans être touchés.
	modules: null,
	// À true, une commande non livrée répond au lieu de rester muette (upsell).
	modulesTeasing: false
};

function depuisEnvironnement() {
	const owners = (process.env.OWNERS || '')
		.split(',')
		.map((id) => id.trim())
		.filter(Boolean);

	const modules = (process.env.MODULES || '')
		.split(',')
		.map((cle) => cle.trim())
		.filter(Boolean);

	return {
		...DEFAUTS,
		prefix: process.env.PREFIX || DEFAUTS.prefix,
		color: process.env.COLOR || DEFAUTS.color,
		guildId: process.env.GUILD_ID || DEFAUTS.guildId,
		owners,
		modules: modules.length ? modules : DEFAUTS.modules
	};
}

function arreter(titre, lignes) {
	console.error('\x1b[31m\n' + titre + '\x1b[0m');
	for (const ligne of lignes) console.error('  ' + ligne);
	console.error('');
	process.exit(1);
}

function charger() {
	let config;

	if (fs.existsSync(CHEMIN_CONFIG)) {
		try {
			config = { ...DEFAUTS, ...JSON.parse(fs.readFileSync(CHEMIN_CONFIG, 'utf8')) };
		} catch (error) {
			arreter('config.json est illisible', [
				'Le fichier existe mais son contenu n\'est pas du JSON valide.',
				'Détail : ' + error.message,
				'Corrigez-le, ou supprimez-le pour qu\'il soit recréé au prochain démarrage.'
			]);
		}
	} else {
		config = depuisEnvironnement();

		try {
			fs.writeFileSync(CHEMIN_CONFIG, JSON.stringify(config, null, 2));
			console.log('[CONFIG] config.json créé à partir des variables d\'environnement');
		} catch (error) {
			console.warn('[CONFIG] config.json n\'a pas pu être écrit :', error.message);
		}
	}

	if (!process.env.TOKEN) {
		arreter('Le token du bot est absent', [
			'Renseignez la variable TOKEN dans le panneau d\'hébergement,',
			'ou dans un fichier .env à la racine (voir .env.example).',
			'Le token se récupère sur https://discord.com/developers/applications'
		]);
	}

	if (!config.guildId) {
		arreter('L\'identifiant du serveur est absent', [
			'Ce bot ne fonctionne que sur un seul serveur et quitte tous les autres.',
			'Sans guildId, il quitterait donc immédiatement le vôtre.',
			'Renseignez la variable GUILD_ID dans le panneau,',
			'ou la clé "guildId" dans config.json.'
		]);
	}

	if (!Array.isArray(config.owners) || config.owners.length === 0) {
		arreter('Aucun propriétaire n\'est défini', [
			'Sans propriétaire, personne ne peut utiliser la moindre commande.',
			'Renseignez la variable OWNERS dans le panneau (identifiants séparés par des virgules),',
			'ou la clé "owners" dans config.json.'
		]);
	}

	// Les modules ne sont pas modifiables par une commande : contrairement au
	// préfixe ou à la couleur, la variable du panneau peut donc primer sur
	// config.json sans risque d'écraser un choix fait par le client. C'est ce qui
	// permet de changer l'offre d'une instance en une variable, sans toucher aux
	// fichiers, et de diagnostiquer à distance.
	if (process.env.MODULES !== undefined) {
		const depuisPanneau = process.env.MODULES
			.split(',')
			.map((cle) => cle.trim())
			.filter(Boolean);
		config.modules = depuisPanneau.length ? depuisPanneau : null;
	}

	return config;
}

const config = charger();

/** Enregistre la configuration courante sur le disque. */
export function sauvegarder() {
	return new Promise((resolve, reject) => {
		fs.writeFile(CHEMIN_CONFIG, JSON.stringify(config, null, 2), (err) =>
			(err ? reject(err) : resolve()));
	});
}

export default config;
