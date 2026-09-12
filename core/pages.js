import { ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags } from 'discord.js';

/**
 * Pagination qui ne disparaît pas.
 *
 * Les listes paginées utilisaient un collecteur : les boutons étaient retirés
 * au bout de 30 ou 60 secondes, et mouraient avec chaque redémarrage. Ici,
 * l'état tient entièrement dans l'identifiant du bouton — liste, argument,
 * page, auteur — et le clic est traité par interactionCreate. Les boutons
 * restent utilisables aussi longtemps que le message existe.
 */

const PREFIXE = 'pages:';
const rendus = new Map();

/**
 * Déclare une liste paginée.
 * `rendu({ guild, arg, page, config })` renvoie `{ embed, pages }`, ou null si
 * la liste n'existe plus (membre parti, rôle supprimé…).
 */
export function enregistrerPages(nom, rendu) {
	rendus.set(nom, rendu);
}

function boutons(nom, arg, page, pages, auteur) {
	if (pages <= 1) return [];
	const id = (cible) => `${PREFIXE}${nom}:${arg}:${cible}:${auteur}`;

	return [new ActionRowBuilder().addComponents(
		new ButtonBuilder().setCustomId(id(page - 1)).setLabel('Précédent').setStyle(ButtonStyle.Secondary).setDisabled(page <= 0),
		new ButtonBuilder().setCustomId(`${id(page)}:n`).setLabel(`${page + 1} / ${pages}`).setStyle(ButtonStyle.Secondary).setDisabled(true),
		new ButtonBuilder().setCustomId(id(page + 1)).setLabel('Suivant').setStyle(ButtonStyle.Secondary).setDisabled(page >= pages - 1)
	)];
}

/** Contenu du message pour une page : à passer à reply() ou update(). */
export async function vuePage(nom, { guild, arg, page = 0, config, auteur }) {
	const rendu = rendus.get(nom);
	if (!rendu) return null;

	const resultat = await rendu({ guild, arg, page, config });
	if (!resultat) return null;

	const derniere = Math.max(resultat.pages - 1, 0);
	const courante = Math.min(Math.max(page, 0), derniere);
	const final = courante === page ? resultat : await rendu({ guild, arg, page: courante, config });

	return { embeds: [final.embed], components: boutons(nom, arg, courante, final.pages, auteur) };
}

export function estBoutonPage(customId) {
	return customId?.startsWith(PREFIXE);
}

export async function gererPage(interaction, config) {
	const [nom, arg, page, auteur] = interaction.customId.slice(PREFIXE.length).split(':');

	if (interaction.user.id !== auteur) {
		return interaction.reply({
			content: `Ces boutons appartiennent à la personne qui a lancé la commande.`,
			flags: MessageFlags.Ephemeral
		}).catch(() => { });
	}

	const vue = await vuePage(nom, { guild: interaction.guild, arg, page: parseInt(page, 10) || 0, config, auteur });
	if (!vue) {
		return interaction.reply({ content: "Cette liste n'est plus disponible.", flags: MessageFlags.Ephemeral }).catch(() => { });
	}

	return interaction.update(vue).catch(() => { });
}
