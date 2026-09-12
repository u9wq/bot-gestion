import db from '#core/db.js';

/**
 * Salons « images uniquement ».
 *
 * Lu à chaque message : la liste est gardée en mémoire et rechargée seulement
 * quand +piconly la modifie, plutôt qu'une requête par message envoyé.
 */
const cache = new Map();

export function salonsPiconly(guildId) {
	if (cache.has(guildId)) return Promise.resolve(cache.get(guildId));

	return new Promise((resolve) => {
		db.all('SELECT channel_id FROM piconly_channels WHERE guild = ?', [guildId], (err, rows) => {
			const salons = new Set(err ? [] : rows.map((r) => r.channel_id));
			cache.set(guildId, salons);
			resolve(salons);
		});
	});
}

export function invaliderPiconly(guildId) {
	cache.delete(guildId);
}
