import { EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, MessageFlags } from 'discord.js';
import config from '#core/config.js';
import { checkPerm, denyIfNoPerm } from '#core/perms.js';
import { libellesActifs } from '#core/modules.js';
import { footerEmbed } from '#core/ui.js';

/**
 * Aide interactive.
 *
 * La liste des commandes est lue dans bot.commands, pas sur le disque. Deux
 * raisons : le handler y a déjà appliqué le filtre des modules livrés, donc
 * l'aide ne peut plus annoncer une commande que le client n'a pas ; et un
 * +help ne réimporte plus les ~109 fichiers de commandes à chaque appel.
 *
 * Le menu ne passe pas par un collecteur. Un collecteur vit en mémoire : il
 * expirait au bout d'une minute, en retirant le menu, et mourait avec chaque
 * redémarrage du bot. Le choix d'une catégorie est traité dans
 * Events/interactionCreate.js via menuAide(), ce qui garde le menu
 * utilisable aussi longtemps que le message existe.
 */

export const PREFIXE_MENU = 'help_';

/**
 * Commandes visibles, regroupées par catégorie et dédoublonnées.
 * `cible` porte author, member et guild : un message, ou une interaction
 * adaptée, pour que le menu recalcule les droits de celui qui clique.
 */
async function categoriesVisibles(bot, cible) {
	// bot.commands contient une entrée par alias : on repasse par le nom.
	const uniques = new Map();
	for (const cmd of bot.commands.values()) {
		if (!uniques.has(cmd.name)) uniques.set(cmd.name, cmd);
	}

	const parCategorie = new Map();
	for (const cmd of uniques.values()) {
		if (!(await checkPerm(cible, cmd.name, config))) continue;

		const categorie = cmd.categorie || 'Autres';
		if (!parCategorie.has(categorie)) parCategorie.set(categorie, []);
		parCategorie.get(categorie).push(cmd);
	}

	// L'ordre d'affichage vient du catalogue de modules ; une catégorie hors
	// catalogue reste affichée, à la fin, plutôt que de disparaître.
	const ordre = libellesActifs();
	const connues = ordre.filter((c) => parCategorie.has(c));
	const autres = [...parCategorie.keys()].filter((c) => !ordre.includes(c)).sort();

	return [...connues, ...autres].map((nom) => ({
		nom,
		commandes: parCategorie.get(nom).sort((a, b) => a.name.localeCompare(b.name))
	}));
}

/**
 * Contenu du message d'aide pour une catégorie donnée : l'embed et le menu,
 * la catégorie affichée étant présélectionnée dans la liste.
 * Renvoie null si l'utilisateur n'a accès à aucune commande.
 */
async function vueAide(bot, cible, nomCategorie) {
	const categories = await categoriesVisibles(bot, cible);
	if (categories.length === 0) return null;

	const courante = categories.find((c) => c.nom === nomCategorie) || categories[0];

	const lignes = courante.commandes.map((cmd) =>
		`**\`${config.prefix}${cmd.helpname || cmd.name}\`**\n${cmd.description || ' '}`);

	const embed = new EmbedBuilder()
		.setTitle(courante.nom)
		.setDescription(`Pour avoir de l’aide sur une commande, utilisez \`${config.prefix}help <commande>\`\nLes paramètres entre \`<...>\` sont obligatoires tandis que ceux entre \`[...]\` sont facultatifs\n\n${lignes.join('\n\n')}`)
		.setColor(config.color)
		.setFooter(await footerEmbed(cible.guild, config));

	// L'identifiant porte l'auteur : le menu reste à celui qui a tapé +help.
	const menu = new ActionRowBuilder().addComponents(
		new StringSelectMenuBuilder()
			.setCustomId(`${PREFIXE_MENU}${cible.author.id}`)
			.setPlaceholder('Choisis une catégorie')
			.addOptions(categories.slice(0, 25).map((cat) => ({
				label: cat.nom.slice(0, 100),
				value: cat.nom.slice(0, 100),
				default: cat.nom === courante.nom
			})))
	);

	return { embeds: [embed], components: [menu] };
}

/** Traite un choix dans le menu. Appelé depuis Events/interactionCreate.js. */
export async function menuAide(bot, interaction) {
	const auteur = interaction.customId.slice(PREFIXE_MENU.length);

	if (interaction.user.id !== auteur) {
		return interaction.reply({
			content: `Ce menu appartient à quelqu'un d'autre. Tape \`${config.prefix}help\` pour ouvrir le tien.`,
			flags: MessageFlags.Ephemeral
		}).catch(() => { });
	}

	const vue = await vueAide(bot, {
		author: interaction.user,
		member: interaction.member,
		guild: interaction.guild
	}, interaction.values[0]);

	if (!vue) return interaction.deferUpdate().catch(() => { });
	return interaction.update(vue).catch(() => { });
}

export const command = {
	name: 'help',
	helpname: 'help',
	description: "Permet d'afficher la liste des commandes",
	help: 'help',
	run: async (bot, message, args) => {

		if (await denyIfNoPerm(message, command.name, config)) return;

		const piedDePage = await footerEmbed(message.guild, config);

		// +help <commande>
		if (args[0]) {
			const recherche = args[0].toLowerCase();
			const cmd = bot.commands.get(recherche);

			if (!cmd) {
				const notFoundEmbed = new EmbedBuilder()
					.setDescription(`La commande \`${args[0]}\` n'existe pas.`)
					.setColor(config.color)
					.setFooter(piedDePage);
				return message.reply({ embeds: [notFoundEmbed], allowedMentions: { repliedUser: false } });
			}

			// La première ligne de `help` est la syntaxe, les suivantes l'expliquent.
			// Tout était placé dans un seul bloc de code, explications comprises.
			const [syntaxe, ...details] = String(cmd.help || cmd.helpname || cmd.name).split('\n');

			const embed = new EmbedBuilder()
				.setTitle(`${config.prefix}${cmd.name}`)
				.setDescription([
					cmd.description || '',
					`\n**Utilisation**\n\`${config.prefix}${syntaxe}\``,
					details.length ? details.join('\n') : null,
					cmd.aliases?.length ? `\n-# Alias : ${cmd.aliases.map((a) => `\`${a}\``).join(', ')}` : null
				].filter((l) => l !== null).join('\n'))
				.setColor(config.color)
				.setFooter(piedDePage);

			return message.reply({ embeds: [embed], allowedMentions: { repliedUser: false } });
		}

		const vue = await vueAide(bot, message);
		if (!vue) return;

		return message.reply({ ...vue, allowedMentions: { repliedUser: false } });
	},
};
