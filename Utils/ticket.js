import db from '#core/db.js';

/** Le salon est-il un ticket ouvert par le bot ? */
export function estTicket(channelId) {
	return new Promise((resolve) => {
		db.get('SELECT channelId FROM ticketchannel WHERE channelId = ?', [channelId], (err, row) => resolve(Boolean(row)));
	});
}
