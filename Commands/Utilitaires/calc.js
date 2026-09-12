import { EmbedBuilder } from 'discord.js';
import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';

/**
 * Évaluation d'une expression arithmétique sans eval.
 * Grammaire : nombres, + - * / % ^, parenthèses, moins unaire.
 */
function calculer(expression) {
	const jetons = expression.replace(/,/g, '.').replace(/[x×]/gi, '*').replace(/÷/g, '/').match(/\d+(?:\.\d+)?|[-+*/%^()]/g);
	if (!jetons || jetons.join('') !== expression.replace(/,/g, '.').replace(/[x×]/gi, '*').replace(/÷/g, '/').replace(/\s+/g, '')) return null;

	let i = 0;
	const lire = () => jetons[i];
	const avancer = () => jetons[i++];

	function facteur() {
		const j = avancer();
		if (j === '-') return -facteur();
		if (j === '+') return facteur();
		if (j === '(') {
			const v = somme();
			if (avancer() !== ')') throw new Error('parenthèse');
			return v;
		}
		const n = Number(j);
		if (Number.isNaN(n)) throw new Error('nombre');
		return n;
	}
	function puissance() {
		const base = facteur();
		return lire() === '^' ? (avancer(), base ** puissance()) : base;
	}
	function produit() {
		let v = puissance();
		while (['*', '/', '%'].includes(lire())) {
			const op = avancer();
			const d = puissance();
			v = op === '*' ? v * d : op === '/' ? v / d : v % d;
		}
		return v;
	}
	function somme() {
		let v = produit();
		while (['+', '-'].includes(lire())) v = avancer() === '+' ? v + produit() : v - produit();
		return v;
	}

	try {
		const resultat = somme();
		return i === jetons.length && Number.isFinite(resultat) ? resultat : null;
	} catch {
		return null;
	}
}

export const command = {
	name: 'calc',
	helpname: 'calc <calcul>',
	description: 'Fait un calcul',
	help: 'calc <calcul>\nExemple : calc (12 + 8) * 3 / 2\nOpérateurs : + - * / % ^ et parenthèses.',
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const expression = args.join(' ');
		const resultat = expression ? calculer(expression) : null;

		// eval() recevait l'expression filtrée : une faute de frappe levait une
		// exception et la commande ne répondait rien.
		if (resultat === null) {
			return send(message.channel, notice(`Calcul invalide. Exemple : \`${config.prefix}calc (12 + 8) * 3\``, config.color));
		}

		const embed = new EmbedBuilder()
			.setColor(config.color)
			.setDescription(`\`${expression}\`\n= **${Number(resultat.toFixed(10))}**`);

		return message.reply({ embeds: [embed], allowedMentions: { repliedUser: false } });
	},
};
