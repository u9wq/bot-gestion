import { send } from '#core/ui.js';

/**
 * Republie un panneau en supprimant le précédent du même type.
 *
 * Sans cette suppression, chaque reconfiguration laisserait un panneau mort
 * de plus dans le salon, avec des boutons qui répondent encore.
 *
 * Générique : le customId identifie le panneau, le module qui l'appelle
 * fournit son propre conteneur. Aucune connaissance métier ici.
 */
export async function refreshPanel(channel, botId, customId, container) {
	const messages = await channel.messages.fetch({ limit: 10 }).catch(() => null);

	if (messages) {
		const previous = messages.find(m =>
			m.author.id === botId && JSON.stringify(m.components ?? []).includes(customId)
		);
		if (previous) await previous.delete().catch(() => { });
	}

	return send(channel, container);
}
