import db from '#core/db.js';
import { ChannelType } from 'discord.js';

const derniereMaj = new Map();

// Discord n'autorise que deux renommages de salon par tranche de dix minutes.
const INTERVALLE = 10 * 60 * 1000;

export async function updateStats(guild, { force = false } = {}) {
	const maintenant = Date.now();
	if (!force && maintenant - (derniereMaj.get(guild.id) || 0) < INTERVALLE) return;
	derniereMaj.set(guild.id, maintenant);

	const row = await new Promise((resolve) => db.get('SELECT * FROM stats WHERE guildId = ?', [guild.id], (err, r) => resolve(err ? null : r)));
	if (!row) return;

	const renommer = async (id, nom) => {
		const salon = guild.channels.cache.get(id);
		if (salon && salon.name !== nom) await salon.setName(nom).catch(() => { });
	};

	const enLigne = guild.members.cache.filter((m) => !m.user.bot && m.presence && m.presence.status !== 'offline').size;
	const enVocal = guild.voiceStates.cache.filter((v) => v.channelId && !v.member?.user.bot).size;

	await renommer(row.memberCh, `👥・Membres : ${guild.memberCount}`);
	await renommer(row.onlineCh, `🌐・En ligne : ${enLigne}`);
	await renommer(row.vocalCh, `🔉・En vocal : ${enVocal}`);
}
