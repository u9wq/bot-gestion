import { AttachmentBuilder, EmbedBuilder } from 'discord.js';
import { readChannels } from '../Utils/logchannel.js';

/**
 * Archivage d'un ticket avant sa suppression.
 *
 * Un salon supprimé emporte toute la conversation. Sur un serveur de vente,
 * c'est une preuve de commande ou l'historique d'un litige qui disparaît. On
 * remonte donc l'échange dans un fichier texte avant de fermer.
 */

const SALON_LOGS = '📁・ticket-logs';
const PAR_PAGE = 100;
const PLAFOND = 2000;

function horodatage(date) {
	return new Date(date).toISOString().slice(11, 19);
}

/** Remonte l'historique complet du salon, du plus ancien au plus récent. */
export async function collecterMessages(channel) {
	const tout = [];
	let avant;

	while (tout.length < PLAFOND) {
		const options = { limit: PAR_PAGE };
		if (avant) options.before = avant;

		const page = await channel.messages.fetch(options).catch(() => null);
		if (!page || page.size === 0) break;

		const messages = [...page.values()];
		tout.push(...messages);
		avant = messages[messages.length - 1].id;

		if (page.size < PAR_PAGE) break;
	}

	// fetch renvoie du plus récent au plus ancien : on remet dans l'ordre de lecture
	return tout.reverse();
}

export function formaterTranscription(channel, messages, auteur) {
	const entete = [
		`Ticket    : ${channel.name}`,
		`Salon     : ${channel.id}`,
		`Sujet     : ${channel.topic || 'aucun'}`,
		`Fermé par : ${auteur?.tag || auteur?.username || 'inconnu'} (${auteur?.id || '?'})`,
		`Date      : ${new Date().toISOString()}`,
		`Messages  : ${messages.length}${messages.length >= PLAFOND ? ` (tronqué à ${PLAFOND})` : ''}`,
		'─'.repeat(60),
		''
	];

	const corps = messages.map((m) => {
		const lignes = [`[${horodatage(m.createdTimestamp)}] ${m.author?.tag || 'inconnu'} (${m.author?.id || '?'})`];

		if (m.content) lignes.push(m.content);

		for (const piece of m.attachments?.values() ?? []) {
			lignes.push(`[pièce jointe] ${piece.name} — ${piece.url}`);
		}

		// Un panneau Components V2 n'a pas de `content` : sans cette ligne, la
		// transcription afficherait un message vide sans expliquer pourquoi.
		if (!m.content && m.attachments?.size === 0) {
			lignes.push(m.embeds?.length || m.components?.length ? '[panneau du bot]' : '[message vide]');
		}

		return lignes.join('\n');
	});

	return entete.concat(corps).join('\n') + '\n';
}

/**
 * Construit la transcription et la dépose dans les logs ticket.
 * En l'absence de salon de logs, elle part en privé à celui qui ferme, plutôt
 * que d'être perdue en silence. Ne lève jamais : un archivage raté ne doit pas
 * empêcher la fermeture.
 */
export async function archiverTicket(channel, auteur, config) {
	try {
		const messages = await collecterMessages(channel);
		const texte = formaterTranscription(channel, messages, auteur);

		const date = new Date().toISOString().slice(0, 10);
		const fichier = new AttachmentBuilder(Buffer.from(texte, 'utf8'), {
			name: `${channel.name}-${date}.txt`
		});

		const embed = new EmbedBuilder()
			.setTitle('Ticket fermé')
			.setDescription(
				`Salon : \`${channel.name}\`\n` +
				`Fermé par : <@${auteur?.id}>\n` +
				`Messages archivés : ${messages.length}`
			)
			.setColor(config?.color || 0xED4245)
			.setTimestamp();

		const channels = await readChannels(channel.guild.id);
		const salonLogs = channels[SALON_LOGS]
			? channel.guild.channels.cache.get(channels[SALON_LOGS])
			: null;

		if (salonLogs) {
			const envoye = await salonLogs
				.send({ embeds: [embed], files: [fichier] })
				.catch(() => null);
			if (envoye) return { ok: true, destination: 'logs', messages: messages.length };
		}

		// Repli : mieux vaut la transcription en privé que pas de transcription.
		const prive = await auteur
			?.send({ embeds: [embed], files: [fichier] })
			.catch(() => null);

		return prive
			? { ok: true, destination: 'prive', messages: messages.length }
			: { ok: false, destination: null, messages: messages.length };
	} catch (error) {
		console.error('[TRANSCRIPT] archivage impossible :', error.message);
		return { ok: false, destination: null, messages: 0 };
	}
}
