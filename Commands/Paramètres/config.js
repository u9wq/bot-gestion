import { sauvegarder, DEFAUTS } from '#core/config.js';
import { denyIfNoPerm } from '#core/perms.js';
import { panel, notice, send, footerText } from '#core/ui.js';

/**
 * Registre des réglages modifiables en jeu.
 *
 * Chaque entrée porte la clé telle qu'elle est tapée dans Discord, la clé
 * correspondante dans config.json, un libellé et une section d'affichage.
 * Le type sert à la validation : color, url, bool, ou texte libre par défaut.
 */
const SETTINGS = {
	// Apparence
	couleur: { key: 'color', label: 'Couleur par défaut de tous les panneaux', type: 'color', required: true, section: 'apparence' },
	couleurticket: { key: 'ticketColor', label: 'Couleur des panneaux ticket', type: 'color', section: 'apparence' },
	couleurvouch: { key: 'vouchColor', label: 'Couleur des avis', type: 'color', section: 'apparence' },
	couleurconfess: { key: 'confessColor', label: 'Couleur des confessions', type: 'color', section: 'apparence' },
	couleursuggest: { key: 'suggestColor', label: 'Couleur des suggestions', type: 'color', section: 'apparence' },
	couleursanction: { key: 'sanctionColor', label: 'Couleur des messages de sanction', type: 'color', section: 'apparence' },

	// Tickets
	titre: { key: 'titre', label: 'Titre du panneau ticket', section: 'tickets' },
	description: { key: 'description', label: 'Description du panneau ticket', section: 'tickets' },
	banniere: { key: 'ticketBanner', label: 'Bannière du panneau ticket', type: 'url', section: 'tickets' },
	ticketouvert: { key: 'ticketOuvertTexte', label: "Message affiché à l'ouverture d'un ticket", section: 'tickets' },
	ticketfermer: { key: 'ticketBoutonFermer', label: 'Libellé du bouton de fermeture', section: 'tickets' },
	ticketmenu: { key: 'ticketMenuPlaceholder', label: 'Invite du menu des catégories', section: 'tickets' },
	ticketsousmenu: { key: 'ticketSousMenuPlaceholder', label: 'Invite du menu des sous-catégories', section: 'tickets' },
	ticketsoustexte: { key: 'ticketSousMenuTexte', label: 'Texte affiché au-dessus des sous-catégories', section: 'tickets' },

	// Captcha
	ctitre: { key: 'ctitre', label: 'Titre du captcha', section: 'captcha' },
	cdescription: { key: 'cdescription', label: 'Description du captcha', section: 'captcha' },
	ccouleur: { key: 'ccolor', label: 'Couleur du captcha', type: 'color', section: 'captcha' },
	cimage: { key: 'cimage', label: 'Image du captcha', type: 'url', section: 'captcha' },
	cemoji: { key: 'cemoji', label: 'Emoji du bouton captcha', section: 'captcha' },
	captchabouton: { key: 'captchaBouton', label: 'Libellé du bouton captcha', section: 'captcha' },

	// Panneaux publics
	confesstitre: { key: 'confessTitre', label: 'Titre du panneau confessions', section: 'panneaux' },
	confesstexte: { key: 'confessDescription', label: 'Texte du panneau confessions', section: 'panneaux' },
	confessbouton: { key: 'confessBouton', label: 'Libellé du bouton confession', section: 'panneaux' },
	confesscarte: { key: 'confessCarteTitre', label: 'Titre des confessions publiées', section: 'panneaux' },
	suggesttitre: { key: 'suggestTitre', label: 'Titre du panneau suggestions', section: 'panneaux' },
	suggesttexte: { key: 'suggestDescription', label: 'Texte du panneau suggestions', section: 'panneaux' },
	suggestbouton: { key: 'suggestBouton', label: 'Libellé du bouton suggestion', section: 'panneaux' },
	suggestcarte: { key: 'suggestCarteTitre', label: 'Titre des suggestions publiées', section: 'panneaux' },

	// Avis
	vouchtitre: { key: 'vouchTitre', label: 'Mot employé pour un avis', section: 'avis' },
	vouchbanniere: { key: 'vouchBanner', label: 'Bannière des avis', type: 'url', section: 'avis' },
	vouchdelai: { key: 'vouchDelai', label: 'Heures entre deux avis (0 = aucun délai)', type: 'int', section: 'avis' },

	// Sanctions
	mpsanction: { key: 'dmOnSanction', label: 'Prévenir le membre sanctionné en MP', type: 'bool', section: 'sanctions' }
};

const SECTIONS = {
	apparence: 'Apparence',
	tickets: 'Tickets',
	captcha: 'Captcha',
	panneaux: 'Panneaux publics',
	avis: 'Avis',
	sanctions: 'Sanctions'
};

const VRAI = ['on', 'true', 'oui', 'yes', '1'];
const FAUX = ['off', 'false', 'non', 'no', '0'];

// Une valeur longue est tronquée dans la liste : à 26 réglages, un panneau
// Discord dépasserait sinon sa limite de 4000 caractères.
const MAX_APERCU = 45;

function display(value, setting, tronquer = false) {
	if (setting?.type === 'bool') return value ? '`activé`' : '`désactivé`';
	if (setting?.type === 'int') return Number(value) === 0 ? '`aucun`' : `\`${Number(value) || 0}\``;
	if (value === undefined || value === null || String(value).trim() === '') return '_vide_';

	let texte = String(value);
	if (tronquer && texte.length > MAX_APERCU) texte = texte.slice(0, MAX_APERCU) + '…';
	return `\`${texte}\``;
}

function ligne(name, config) {
	const setting = SETTINGS[name];
	const value = config[setting.key];
	const vide = value === undefined || String(value).trim() === '';
	const shown = setting.type === 'color' && vide
		? `_suit ${display(config.color)}_`
		: display(value, setting, true);
	return `**${name}** · ${setting.label}\n-# ${shown}`;
}

export const command = {
	name: 'config',
	helpname: 'config [section/clé] [valeur/reset]',
	aliases: ['setconfig'],
	description: 'Permet de configurer les textes et couleurs des panneaux',
	help: "config [section/clé] [valeur/reset]\nSans argument, affiche tout. Une section seule n'affiche que ses réglages.\nSections : apparence, tickets, captcha, panneaux, avis, sanctions",
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const keys = Object.keys(SETTINGS);
		const demande = args[0]?.toLowerCase();

		// Liste complète, ou liste d'une seule section
		if (!demande || SECTIONS[demande]) {
			const sections = demande ? [demande] : Object.keys(SECTIONS);
			const blocs = sections.map(s => {
				const dedans = keys.filter(k => SETTINGS[k].section === s);
				return `## ${SECTIONS[s]}\n${dedans.map(k => ligne(k, config)).join('\n')}`;
			});

			return send(message.channel, panel({
				title: 'Configuration',
				body: `${blocs.join('\n\n')}\n\nPour modifier : \`${config.prefix}config <clé> <valeur>\``,
				accent: config.color,
				footer: await footerText(message.guild, config, { updated: false })
			}));
		}

		const name = demande;
		const setting = SETTINGS[name];

		if (!setting) {
			return send(message.channel, notice(
				`Clé inconnue. Affiche la liste avec \`${config.prefix}config\`, ou une section : ${Object.keys(SECTIONS).map(s => `\`${s}\``).join(', ')}`,
				config.color
			));
		}

		if (!args[1]) {
			return send(message.channel, notice(
				`**${name}** · ${setting.label}\n${display(config[setting.key], setting)}`,
				config.color
			));
		}

		const raw = args.slice(1).join(' ').trim();
		const value = raw.toLowerCase() === 'reset' ? '' : raw;

		if (value === '' && setting.required) {
			return send(message.channel, notice(
				`**${name}** ne peut pas être vidé : c'est la couleur de repli des autres panneaux.`,
				config.color
			));
		}

		if (setting.type === 'bool') {
			const brut = value.toLowerCase();
			if (![...VRAI, ...FAUX].includes(brut)) {
				return send(message.channel, notice(`**${name}** attend \`on\` ou \`off\`.`, config.color));
			}

			config[setting.key] = VRAI.includes(brut);

			try {
				await sauvegarder();
			} catch (err) {
				console.error('Erreur lors de la sauvegarde de la configuration :', err);
				return send(message.channel, notice('Une erreur est survenue lors de la sauvegarde.', config.color));
			}

			return send(message.channel, notice(
				`**${name}** est maintenant ${display(config[setting.key], setting)}`,
				config.color
			));
		}

		if (setting.type === 'int') {
			// `reset` sur un nombre revient au defaut du produit : le vider
			// laisserait une chaine vide dans un calcul de duree.
			const nombre = value === '' ? DEFAUTS[setting.key] : Number(value);

			if (!Number.isInteger(nombre) || nombre < 0) {
				return send(message.channel, notice(`**${name}** attend un nombre entier positif, ou \`0\`.`, config.color));
			}

			config[setting.key] = nombre;

			try {
				await sauvegarder();
			} catch (err) {
				console.error('Erreur lors de la sauvegarde de la configuration :', err);
				return send(message.channel, notice('Une erreur est survenue lors de la sauvegarde.', config.color));
			}

			return send(message.channel, notice(
				`**${name}** vaut maintenant ${display(nombre, setting)}`,
				config.color
			));
		}

		if (value !== '') {
			if (setting.type === 'color' && !/^#([0-9a-fA-F]{6})$/.test(value)) {
				return send(message.channel, notice('La couleur doit être au format `#RRGGBB`.', config.color));
			}
			if (setting.type === 'url' && !/^https?:\/\//i.test(value)) {
				return send(message.channel, notice("L'image doit être un lien commençant par `http`.", config.color));
			}
		}

		config[setting.key] = value;

		try {
			await sauvegarder();
		} catch (err) {
			console.error('Erreur lors de la sauvegarde de la configuration :', err);
			return send(message.channel, notice('Une erreur est survenue lors de la sauvegarde.', config.color));
		}

		return send(message.channel, notice(
			value === ''
				? `**${name}** a été vidé, il reprend sa valeur par défaut.`
				: `**${name}** vaut maintenant ${display(value, setting)}`,
			config.color
		));
	}
}
