import { estOwner } from '#core/perms.js';

/**
 * Résolution de la personne visée par une commande.
 *
 * Les commandes lisaient d'abord message.mentions. Or Discord range dans les
 * mentions l'auteur du message auquel on répond : taper « +ban @X » en
 * réponse à Y pouvait bannir Y. On lit donc l'argument lui-même, mention ou
 * identifiant, et rien d'autre.
 */
const MOTIF = /^(?:<@!?(\d{17,20})>|(\d{17,20}))$/;

export function extraireId(arg) {
	const m = MOTIF.exec(String(arg ?? '').trim());
	return m ? (m[1] || m[2]) : null;
}

export async function membreCible(message, arg) {
	const id = extraireId(arg);
	return id ? message.guild.members.fetch(id).catch(() => null) : null;
}

export async function utilisateurCible(message, arg) {
	const id = extraireId(arg);
	return id ? message.client.users.fetch(id).catch(() => null) : null;
}

export function roleCible(message, arg) {
	const m = /^(?:<@&(\d{17,20})>|(\d{17,20}))$/.exec(String(arg ?? '').trim());
	return m ? message.guild.roles.cache.get(m[1] || m[2]) ?? null : null;
}

/** Propriétaire du serveur ou owner du bot : pas soumis à la hiérarchie des rôles. */
async function estPrivilegie(message, config) {
	return message.author.id === message.guild.ownerId || estOwner(message.author.id, config);
}

/**
 * Peut-on sanctionner ce membre ? Renvoie la raison du refus, ou null.
 *
 * Le propriétaire du serveur et les owners ne sont pas soumis à la hiérarchie
 * des rôles : avant, un propriétaire sans rôle ne pouvait bannir personne,
 * son rôle le plus haut étant @everyone.
 */
export async function refusSanction(message, cible, config) {
	if (!cible) return "Membre introuvable. Mentionne-le ou donne son identifiant.";
	if (cible.id === message.author.id) return 'Tu ne peux pas te sanctionner toi-même.';
	if (cible.id === message.guild.ownerId) return 'Le propriétaire du serveur ne peut pas être sanctionné.';
	if (cible.id === message.client.user.id) return 'Je ne peux pas me sanctionner moi-même.';

	if (!(await estPrivilegie(message, config)) && message.member.roles.highest.position <= cible.roles.highest.position) {
		return `Le rôle le plus haut de <@${cible.id}> est supérieur ou égal au tien.`;
	}

	if (!cible.manageable) {
		return `Mon rôle est en dessous de celui de <@${cible.id}> : place le rôle du bot plus haut dans les paramètres du serveur.`;
	}

	return null;
}


/** Peut-on donner ou retirer ce rôle ? Renvoie la raison du refus, ou null. */
export function verifierRole(message, role, privilegie = message.author.id === message.guild.ownerId) {
	if (role.managed) return `${role} est géré par une intégration et ne peut pas être attribué à la main.`;
	if (!privilegie && message.member.roles.highest.position <= role.position) return `${role} est supérieur ou égal à ton rôle le plus haut.`;
	if (!role.editable) return `${role} est au-dessus du rôle du bot : place le rôle du bot plus haut.`;
	return null;
}

/**
 * Même question pour un rôle que le bot donnera ensuite tout seul (à l'arrivée,
 * au captcha, au soutien) : celui qui le règle finit par l'obtenir, donc il ne
 * peut pas choisir un rôle supérieur ou égal au sien.
 */
export async function refusRoleAutomatique(message, role, config) {
	return verifierRole(message, role, await estPrivilegie(message, config));
}
