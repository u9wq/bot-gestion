import db from '#core/db.js';

/**
 * Conditions de service.
 *
 * Le texte vit en base et s'édite depuis Discord avec +settos. Les valeurs
 * ci-dessous ne servent que tant qu'aucune version n'a été enregistrée : une
 * installation existante affiche donc exactement ce qu'elle affichait avant.
 */
export const TITRE_DEFAUT = 'Conditions de service';

export const TEXTE_DEFAUT = [
	'1. Paiement en PayPal ou crypto. Je commence à bosser dès que le paiement est reçu.',
	'2. Le prix du bot couvre le développement et l’installation. L’hébergement n’est pas compris — je peux te conseiller un hébergeur, mais c’est un abonnement à part que tu gères toi-même.',
	'3. Une fois le bot livré et qu’il fonctionne comme prévu dans le brief, pas de remboursement. Si jamais je n’arrive pas à livrer le service, tu es remboursé intégralement.',
	'4. Les délais donnés sont indicatifs — ça peut varier selon ma charge de travail du moment.',
	'5. S’il y a du retard, je te préviens et je fais en sorte de livrer au plus vite.',
	'6. Pour le support après livraison, deux options :',
	'  - **Ticket à l’unité, 2€** : chaque nouvelle demande (bug ou petit ajustement) = 1 ticket. Si tu reviens sur le même sujet le même jour, c’est gratuit.',
	'  - **Abonnement 30 jours, 10€** : corrections et ajustements mineurs illimités pendant un mois.',
	'7. Un ticket ou l’abonnement couvrent les bugs et les petits ajustements. Pour une nouvelle fonctionnalité, on repart sur un devis à part.',
	'8. Le code t’appartient une fois le bot payé en entier.',
	'9. Je ne suis pas responsable des problèmes liés à l’hébergement que tu choisis — ça reste géré par ton hébergeur, pas par moi.'
].join('\n');

/** Limite d'un champ de modale Discord. Le texte par défaut fait ~1240 caractères. */
export const MAX_TEXTE = 4000;
export const MAX_TITRE = 100;

/** Renvoie les conditions en vigueur, ou les valeurs par défaut. */
export function lireTos(guildId) {
	return new Promise((resolve) => {
		db.get('SELECT titre, texte FROM tos WHERE guild = ?', [guildId], (err, row) => {
			if (err || !row) return resolve({ titre: TITRE_DEFAUT, texte: TEXTE_DEFAUT, personnalise: false });
			resolve({
				titre: row.titre || TITRE_DEFAUT,
				texte: row.texte || TEXTE_DEFAUT,
				personnalise: true
			});
		});
	});
}

export function ecrireTos(guildId, titre, texte) {
	return new Promise((resolve, reject) => {
		db.run(
			'INSERT OR REPLACE INTO tos (guild, titre, texte) VALUES (?, ?, ?)',
			[guildId, titre, texte],
			(err) => (err ? reject(err) : resolve())
		);
	});
}

export function effacerTos(guildId) {
	return new Promise((resolve, reject) => {
		db.run('DELETE FROM tos WHERE guild = ?', [guildId], (err) => (err ? reject(err) : resolve()));
	});
}
