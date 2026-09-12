import db from "#core/db.js";

/**
 * Le role "soutien" est attribue aux membres dont le statut personnalise
 * contient un texte donne.
 *
 * Discord emet presenceUpdate a chaque changement de statut de chaque membre :
 * sur un serveur actif, cela represente un flux continu. Interroger la base a
 * chaque evenement saturait le disque pour lire une valeur qui ne change
 * pratiquement jamais. La configuration est donc mise en cache une minute.
 */
const CACHE_MS = 60 * 1000;
const cache = new Map();

function configSoutien(guildId) {
	const connu = cache.get(guildId);
	if (connu && connu.expire > Date.now()) return Promise.resolve(connu.valeur);

	return new Promise((resolve) => {
		db.get('SELECT id, texte FROM soutien WHERE guild = ?', [guildId], (err, row) => {
			// On memorise aussi l'absence de configuration : c'est le cas le plus
			// frequent, et celui qui doit coûter le moins cher.
			const valeur = err || !row ? null : row;
			cache.set(guildId, { valeur, expire: Date.now() + CACHE_MS });
			resolve(valeur);
		});
	});
}

/** Appelee par +soutien pour que le changement soit pris en compte aussitot. */
export function invaliderCacheSoutien(guildId) {
	cache.delete(guildId);
}

export default {
	name: 'presenceUpdate',
	async execute(oldPresence, newPresence) {
		if (!newPresence || !newPresence.guild || !newPresence.member) return;

		const config = await configSoutien(newPresence.guild.id);
		if (!config) return;

		const { id: role_id, texte } = config;
		const role = newPresence.guild.roles.cache.get(role_id);
		if (!role) return;

		const member = newPresence.member;
		const aLeStatut = newPresence.activities?.some(a =>
			a.type === 4 && a.state && a.state.toLowerCase().includes(texte.toLowerCase())
		);

		// Rien a faire si le membre est deja dans l'etat voulu : on evite un
		// appel a l'API Discord a chaque battement de presence.
		const aLeRole = member.roles.cache.has(role_id);
		if (aLeStatut === aLeRole) return;

		if (aLeStatut) await member.roles.add(role_id).catch(() => { });
		else await member.roles.remove(role_id).catch(() => { });
	}
};
