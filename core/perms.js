/**
 * Controle d'acces aux commandes.
 *
 * Cinq niveaux testes dans l'ordre, le premier qui repond oui autorise :
 *   1. owners declares dans la configuration      -> acces total, non revocable en jeu
 *   2. mode public actif ET commande marquee      -> ouverture a tout le serveur
 *   3. utilisateur present dans la whitelist      -> contourne les niveaux
 *   4. owners ajoutes en base par +setowner       -> equivalents aux premiers
 *   5. niveaux 1 a 12 attribues aux roles         -> le mecanisme courant
 *
 * Le niveau 5 croise deux tables : `permissions` associe un role a un niveau,
 * `cmdperm` associe une commande a ce meme niveau. Un membre passe si l'un de
 * ses roles porte un niveau auquel la commande est rattachee.
 *
 * Ce module a remplace 89 copies identiques de cette logique, une par commande.
 */
import db from '#core/db.js';

/**
 * Un utilisateur échappe-t-il aux protections automatiques ?
 *
 * Distinct de checkPerm : celui-ci répond « a le droit de lancer telle
 * commande », celui-là « ne doit pas être sanctionné par l'antiraid ».
 *
 * Cette fonction remplace six copies quasi identiques (channelCreate,
 * channelDelete, guildUpdate, guildMemberUpdate, webhooksUpdate,
 * messageCreate). La copie de messageCreate omettait le test sur
 * config.owners : un owner déclaré dans config.json mais absent de la table
 * owner était donc exempté de l'antiwebhook mais pas de l'antispam.
 * L'unification corrige cette incohérence.
 */
export async function estExempt(userId, config) {
	if (config?.owners?.includes(userId)) return true;

	return new Promise((resolve) => {
		db.get('SELECT id FROM owner WHERE id = ?', [userId], (err, row) => {
			if (row) return resolve(true);
			db.get('SELECT id FROM whitelist WHERE id = ?', [userId], (err2, row2) => {
				resolve(!!row2);
			});
		});
	});
}

/** Owner du bot : déclaré dans config.json, ou ajouté par +setowner. */
export async function estOwner(userId, config) {
	if (config?.owners?.includes(userId)) return true;
	return new Promise((resolve) => {
		db.get('SELECT id FROM owner WHERE id = ?', [userId], (err, row) => resolve(Boolean(row)));
	});
}

export async function checkPerm(message, commandName, config) {
	if (config.owners.includes(message.author.id)) return true;

	const publicStatut = await new Promise((resolve, reject) => {
		db.get('SELECT statut FROM public WHERE guild = ? AND statut = ?', [message.guild.id, 'on'], (err, row) => {
			if (err) reject(err);
			resolve(!!row);
		});
	});

	if (publicStatut) {
		const checkPublicCmd = await new Promise((resolve, reject) => {
			db.get('SELECT command FROM cmdperm WHERE perm = ? AND command = ? AND guild = ?', ['public', commandName, message.guild.id], (err, row) => {
				if (err) reject(err);
				resolve(!!row);
			});
		});
		if (checkPublicCmd) return true;
	}

	try {
		const checkUserWl = await new Promise((resolve, reject) => {
			db.get('SELECT id FROM whitelist WHERE id = ?', [message.author.id], (err, row) => {
				if (err) reject(err);
				resolve(!!row);
			});
		});
		if (checkUserWl) return true;

		const checkDbOwner = await new Promise((resolve, reject) => {
			db.get('SELECT id FROM owner WHERE id = ?', [message.author.id], (err, row) => {
				if (err) reject(err);
				resolve(!!row);
			});
		});
		if (checkDbOwner) return true;

		const roles = message.member.roles.cache.map(role => role.id);

		const permissions = await new Promise((resolve, reject) => {
			db.all('SELECT perm FROM permissions WHERE id IN (' + roles.map(() => '?').join(',') + ') AND guild = ?', [...roles, message.guild.id], (err, rows) => {
				if (err) reject(err);
				resolve(rows.map(row => row.perm));
			});
		});
		if (permissions.length === 0) return false;

		const checkCmdPermLevel = await new Promise((resolve, reject) => {
			db.all('SELECT command FROM cmdperm WHERE perm IN (' + permissions.map(() => '?').join(',') + ') AND guild = ?', [...permissions, message.guild.id], (err, rows) => {
				if (err) reject(err);
				resolve(rows.map(row => row.command));
			});
		});

		return checkCmdPermLevel.includes(commandName);
	} catch (error) {
		console.error('Erreur lors de la vérification des permissions:', error);
		return false;
	}
}

export async function denyIfNoPerm(message, commandName, config) {
	if (await checkPerm(message, commandName, config)) return false;

	const { notice, send } = await import('#core/ui.js');
	const msg = await send(message.channel, notice("Vous n'avez pas la permission d'utiliser cette commande", config.color));
	// Effacé pour ne pas encombrer le salon quand un membre essaie une commande
	// staff, mais laissé assez longtemps pour être lu : deux secondes ne
	// suffisaient pas.
	setTimeout(() => msg.delete().catch(() => { }), 6000);
	return true;
}

/**
 * Meme controle, mais depuis une interaction (bouton, menu, modale).
 *
 * checkPerm attend un message : il lit author, member et guild. Une interaction
 * expose les memes donnees sous d'autres noms, d'ou cette adaptation. Passer le
 * nom d'une commande existante fait heriter le composant de ses droits, sans
 * second systeme de permissions a configurer.
 */
export function checkPermInteraction(interaction, commandName, config) {
	return checkPerm({
		author: interaction.user,
		member: interaction.member,
		guild: interaction.guild
	}, commandName, config);
}
