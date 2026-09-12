import { EmbedBuilder } from 'discord.js';
import { auditCommand } from '../Utils/audit.js';
import { estActif } from '#core/modules.js';
import { estExempt } from '#core/perms.js';
import { notice, send, resolveColor } from '#core/ui.js';
import { protections, sanctionner } from '#core/antiraid.js';
import { salonsPiconly } from '../Utils/piconly.js';

const ANTIRAID_LIVRE = estActif('antiraid');
const spamMap = new Map();

// Sans drapeau g : une expression /g garde sa position entre deux appels à
// test(), et l'ancienne version laissait passer un lien sur deux.
const LIEN = /https?:\/\/\S+/i;
const INVITATION = /(discord\.gg|discord(app)?\.com\/invite)\/\S+/i;
const GIF = /(tenor\.com|giphy\.com|\.gif(\?\S*)?$)/i;

export default {
	name: 'messageCreate',
	async execute(message, bot, config) {
		if (!message.guild || message.author.bot) return;

		if (ANTIRAID_LIVRE && message.author.id !== message.guild.ownerId) {
			// Une seule lecture de la configuration et un seul contrôle
			// d'exemption par message, au lieu de trois de chaque.
			const exempt = await estExempt(message.author.id, config);
			if (!exempt) {
				const p = await protections(message.guild.id);
				if (await filtrer(message, p, config)) return;
			}
		}

		await executerCommande(message, bot, config);
	},
};

/** Applique les protections. Renvoie true si le message a été supprimé. */
async function filtrer(message, p, config) {
	const texte = message.content || '';

	const piconly = await salonsPiconly(message.guild.id);
	if (piconly.has(message.channel.id) && message.attachments.size === 0) {
		await message.delete().catch(() => { });
		return true;
	}

	if (p.antilink) {
		const invitation = INVITATION.test(texte);
		const liens = texte.split(/\s+/).filter((mot) => LIEN.test(mot));
		const seulementDesGifs = liens.length > 0 && !invitation && liens.every((l) => GIF.test(l));

		const interdit = p.type === 'invite' ? invitation : (invitation || (liens.length > 0 && !seulementDesGifs));
		if (interdit) {
			await message.delete().catch(() => { });
			avertir(message, config, `<@${message.author.id}>, les ${p.type === 'invite' ? 'invitations' : 'liens'} ne sont pas autorisés ici.`);
			await sanctionner(message.guild, message.author.id, 'antilink', config, `a envoyé un lien dans <#${message.channel.id}>.`);
			return true;
		}
	}

	if (p.antieveryone && message.mentions.everyone) {
		await message.delete().catch(() => { });
		await sanctionner(message.guild, message.author.id, 'antieveryone', config, `a mentionné everyone dans <#${message.channel.id}>.`);
		return true;
	}

	if (p.antispam) {
		const limite = p.nombremessage || 3;
		// La colonne vaut 10 par défaut en base, soit 10 ms si on la lit telle
		// quelle : l'antispam activé sans réglage ne se déclenchait jamais.
		const fenetre = p.sous >= 1000 ? p.sous : (p.sous || 10) * 1000;

		if (!spamMap.has(message.guild.id)) spamMap.set(message.guild.id, new Map());
		const serveur = spamMap.get(message.guild.id);
		const maintenant = Date.now();
		const recents = (serveur.get(message.author.id) || []).filter((t) => maintenant - t < fenetre);
		recents.push(maintenant);
		serveur.set(message.author.id, recents);

		if (recents.length >= limite) {
			serveur.set(message.author.id, []);
			const resultat = await sanctionner(message.guild, message.author.id, 'antispam', config,
				`a envoyé ${recents.length} messages en ${Math.round(fenetre / 1000)} s dans <#${message.channel.id}>.`,
				{ dureeTimeout: p.timeout || 60000 });
			avertir(message, config, `<@${message.author.id}> a été sanctionné pour spam. ${resultat}`);
		}
	}

	return false;
}

/** Avertissement court dans le salon : le détail permanent est dans les logs raid. */
function avertir(message, config, texte) {
	const embed = new EmbedBuilder().setColor(resolveColor(config.color)).setDescription(texte);
	message.channel.send({ embeds: [embed], allowedMentions: { users: [message.author.id] } })
		.then((m) => setTimeout(() => m.delete().catch(() => { }), 5000))
		.catch(() => { });
}

/**
 * Répartiteur de commandes.
 *
 * Deux entrées possibles : une mention du bot, ou le préfixe configuré. Dans
 * les deux cas le premier mot devient le nom de commande, le reste les
 * arguments. `bot.commands` contient noms et alias, tous pointant vers le même
 * objet : une seule lecture suffit pour résoudre les deux.
 */
async function executerCommande(message, bot, config) {
	const mention = new RegExp(`^<@!?${bot.user.id}>`);
	let contenu;

	if (mention.test(message.content)) {
		contenu = message.content.replace(mention, '').trim();
		if (!contenu) {
			return send(message.channel, notice(`Mon préfixe est \`${config.prefix}\`. Tape \`${config.prefix}help\` pour la liste des commandes.`, config.color));
		}
	} else if (message.content.startsWith(config.prefix)) {
		contenu = message.content.slice(config.prefix.length).trim();
	} else {
		return;
	}

	const args = contenu.split(/ +/);
	const nom = args.shift()?.toLowerCase();
	const commande = nom && bot.commands.get(nom);
	if (!commande) {
		if (!mention.test(message.content)) return;
		return send(message.channel, notice(`Commande inconnue. Mon préfixe est \`${config.prefix}\`, tape \`${config.prefix}help\` pour la liste.`, config.color));
	}

	auditCommand(message, commande.name, args, config).catch(() => { });

	// Filet commun : une erreur imprévue dans une commande répondait par un
	// silence complet. Le membre sait maintenant que la commande a échoué.
	try {
		await commande.run(bot, message, args, config);
	} catch (error) {
		console.error(`[COMMANDE] ${commande.name} :`, error);
		await send(message.channel, notice(
			`La commande \`${config.prefix}${commande.name}\` a rencontré une erreur. Vérifie son utilisation avec \`${config.prefix}help ${commande.name}\`.`,
			config.color
		)).catch(() => { });
	}
}
