import { EmbedBuilder } from 'discord.js';
import db from '#core/db.js';
import { estExempt, denyIfNoPerm } from '#core/perms.js';
import { resolveColor, notice, send } from '#core/ui.js';
import sendLog from '../Events/sendlog.js';

/**
 * Socle commun des protections antiraid.
 *
 * Chaque événement recopiait sa propre version de trois étapes : retrouver
 * l'auteur dans le journal d'audit, vérifier qu'il n'est pas exempté, puis le
 * sanctionner. Les copies avaient divergé, et plusieurs étaient dangereuses :
 *
 *  - le journal d'audit était lu sans limite d'âge. L'antiupdate sanctionnait
 *    donc l'auteur de la dernière modification du serveur, même vieille d'un
 *    mois, dès qu'un boost déclenchait l'événement ;
 *  - le bot ne s'exemptait pas lui-même. Avec l'antichannel actif, il
 *    supprimait les salons de ticket qu'il venait de créer ;
 *  - l'antiwebhook ne lisait jamais son interrupteur et sanctionnait même
 *    désactivé.
 *
 * Tout passe maintenant par ce module.
 */

/** Libellé affiché et sanction appliquée tant que +punish n'a rien défini. */
export const MODULES = {
	antispam: { libelle: 'Antispam', defaut: 'timeout' },
	antilink: { libelle: 'Antilien', defaut: 'timeout' },
	antieveryone: { libelle: 'Antieveryone', defaut: 'timeout' },
	antichannel: { libelle: 'Antichannel', defaut: 'derank' },
	antirole: { libelle: 'Antirole', defaut: 'derank' },
	antiupdate: { libelle: 'Antiupdate', defaut: 'derank' },
	antivanity: { libelle: 'Antivanity', defaut: 'derank' },
	antiwebhook: { libelle: 'Antiwebhook', defaut: 'derank' },
	antiban: { libelle: 'Antiban', defaut: 'derank' },
	antibot: { libelle: 'Antibot', defaut: 'kick' },
	antitoken: { libelle: 'Antitoken', defaut: 'kick' }
};

export const SANCTIONS = ['ban', 'kick', 'derank', 'timeout'];

/** Délai au-delà duquel une entrée du journal d'audit n'est plus attribuée. */
const FRAICHEUR_MS = 15 * 1000;

/** Toute la configuration antiraid du serveur, en une seule requête. */
export function protections(guildId) {
	return new Promise((resolve) => {
		db.get('SELECT * FROM antiraid WHERE guild = ?', [guildId], (err, row) => resolve(err || !row ? {} : row));
	});
}

/** Active ou désactive une protection. */
export function basculer(guildId, module, actif) {
	return new Promise((resolve, reject) => {
		db.run(
			`INSERT INTO antiraid (guild, ${module}) VALUES (?, ?) ON CONFLICT(guild) DO UPDATE SET ${module} = excluded.${module}`,
			[guildId, actif ? 1 : 0],
			(err) => (err ? reject(err) : resolve())
		);
	});
}

/** Sanction configurée par +punish pour un module, ou celle par défaut. */
export function sanctionDe(guildId, module) {
	return new Promise((resolve) => {
		db.get('SELECT punition FROM punish WHERE guild = ? AND module = ?', [guildId, module], (err, row) => {
			resolve(row?.punition || MODULES[module]?.defaut || 'derank');
		});
	});
}

/**
 * Auteur d'une action récente dans le journal d'audit.
 * `cible` restreint à l'entrée qui concerne cet objet (salon, membre…).
 * Renvoie null si rien d'assez récent : mieux vaut ne pas sanctionner que
 * sanctionner la mauvaise personne.
 */
export async function executeurRecent(guild, type, { cible, filtre } = {}) {
	const journal = await guild.fetchAuditLogs({ type, limit: 6 }).catch(() => null);
	if (!journal) return null;

	const entree = journal.entries.find((e) =>
		Date.now() - e.createdTimestamp < FRAICHEUR_MS &&
		(!cible || e.target?.id === cible || e.targetId === cible) &&
		(!filtre || filtre(e))
	);

	return entree?.executor ?? null;
}

/**
 * Personne que les protections ne doivent jamais toucher : le bot lui-même,
 * le propriétaire du serveur, les owners et la whitelist.
 */
export async function estProtege(guild, userId, config) {
	if (!userId) return true;
	if (userId === guild.client.user.id) return true;
	if (userId === guild.ownerId) return true;
	return estExempt(userId, config);
}

const VERBES = {
	ban: 'banni',
	kick: 'expulsé',
	derank: 'dérank',
	timeout: 'exclu temporairement'
};

/**
 * Applique la sanction du module et consigne le tout dans les logs raid, en un
 * seul message : ce qui a été détecté, et ce qui a été fait ou pourquoi non.
 */
export async function sanctionner(guild, userId, module, config, detail, { dureeTimeout = 60 * 1000 } = {}) {
	const sanction = await sanctionDe(guild.id, module);
	const membre = await guild.members.fetch(userId).catch(() => null);
	const libelle = MODULES[module]?.libelle || module;

	let resultat;
	if (!membre) {
		resultat = "Membre introuvable, aucune sanction appliquée.";
	} else if (!{ ban: membre.bannable, kick: membre.kickable, derank: membre.manageable, timeout: membre.moderatable }[sanction]) {
		resultat = `Sanction \`${sanction}\` impossible : son rôle est au-dessus de celui du bot.`;
	} else {
		try {
			if (sanction === 'ban') await membre.ban({ reason: libelle });
			else if (sanction === 'kick') await membre.kick(libelle);
			else if (sanction === 'derank') await membre.roles.set([], libelle);
			else await membre.timeout(dureeTimeout, libelle);
			resultat = `Sanction : ${VERBES[sanction] || sanction}.`;
		} catch (error) {
			resultat = `Sanction \`${sanction}\` impossible : ${error.message}`;
		}
	}

	const embed = new EmbedBuilder()
		.setTitle(libelle)
		.setDescription(`<@${userId}> ${detail}\n${resultat}`)
		.setColor(resolveColor(config?.color))
		.setTimestamp();

	sendLog(guild, embed, 'raidlog');
	return resultat;
}

/**
 * Commande on/off commune aux protections simples.
 *
 * Les huit commandes antiban, antibot… étaient huit copies du même fichier.
 * Sans argument, elle affiche l'état au lieu de répondre par un usage sec.
 */
export function commandeBascule(module) {
	return async (bot, message, args, config) => {

		if (await denyIfNoPerm(message, module, config)) return;

		const libelle = MODULES[module].libelle;
		const choix = args[0]?.toLowerCase();

		if (!['on', 'off'].includes(choix)) {
			const actif = Boolean((await protections(message.guild.id))[module]);
			const sanction = await sanctionDe(message.guild.id, module);
			return send(message.channel, notice(
				`**${libelle}** : ${actif ? 'activé' : 'désactivé'} · sanction \`${sanction}\`\n` +
				`-# \`${config.prefix}${module} on\` ou \`off\` · sanction : \`${config.prefix}punish ${module} <ban/kick/derank/timeout>\``,
				config.color
			));
		}

		try {
			await basculer(message.guild.id, module, choix === 'on');
		} catch (error) {
			console.error(`[ANTIRAID] ${module} :`, error.message);
			return send(message.channel, notice('La protection n\'a pas pu être enregistrée.', config.color));
		}

		return send(message.channel, notice(
			choix === 'on'
				? `**${libelle}** activé.\n-# Les owners, la whitelist et le propriétaire du serveur ne sont jamais sanctionnés.`
				: `**${libelle}** désactivé.`,
			config.color
		));
	};
}
