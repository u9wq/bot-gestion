import { EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder } from 'discord.js';
import config from '#core/config.js';
import { checkPerm } from '#core/perms.js';
import { libellesActifs } from '#core/modules.js';

/**
 * Aide interactive.
 *
 * La liste des commandes est lue dans bot.commands, pas sur le disque. Deux
 * raisons : le handler y a déjà appliqué le filtre des modules livrés, donc
 * l'aide ne peut plus annoncer une commande que le client n'a pas ; et un
 * +help ne réimporte plus les ~109 fichiers de commandes à chaque appel.
 */

/** Commandes visibles par l'auteur, regroupées par catégorie et dédoublonnées. */
async function categoriesVisibles(bot, message) {
	// bot.commands contient une entrée par alias : on repasse par le nom.
	const uniques = new Map();
	for (const cmd of bot.commands.values()) {
		if (!uniques.has(cmd.name)) uniques.set(cmd.name, cmd);
	}

	const parCategorie = new Map();
	for (const cmd of uniques.values()) {
		if (!(await checkPerm(message, cmd.name, config))) continue;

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

export const command = {
	name: 'help',
	helpname: 'help',
	description: "Permet d'afficher la liste des commandes",
	help: 'help',
	run: async (bot, message, args) => {

		if (!(await checkPerm(message, command.name, config))) {
			const noacces = new EmbedBuilder()
				.setDescription("Vous n'avez pas la permission d'utiliser cette commande")
				.setColor(config.color);
			return message.reply({ embeds: [noacces], allowedMentions: { repliedUser: true } })
				.then(m => setTimeout(() => m.delete().catch(() => { }), 2000));
		}

		// +help <commande>
		if (args[0]) {
			const recherche = args[0].toLowerCase();
			const cmd = bot.commands.get(recherche);

			if (!cmd) {
				const notFoundEmbed = new EmbedBuilder()
					.setDescription(`La commande \`${args[0]}\` n'existe pas.`)
					.setColor(config.color)
					.setFooter({ text: bot.user.username });
				return message.reply({ embeds: [notFoundEmbed], allowedMentions: { repliedUser: false } });
			}

			const embed = new EmbedBuilder()
				.setTitle(`${cmd.name}`)
				.setDescription(cmd.description || 'Aucune description')
				.addFields(
					{ name: 'Utilisation', value: `\`${config.prefix}${cmd.help}\`` },
					{ name: 'Alias', value: cmd.aliases?.length ? cmd.aliases.join(', ') : '  ' }
				)
				.setColor(config.color)
				.setFooter({ text: bot.user.username });

			return message.reply({ embeds: [embed], allowedMentions: { repliedUser: false } });
		}

		const categories = await categoriesVisibles(bot, message);
		if (categories.length === 0) return;

		const catagor = categories.map(({ nom, commandes }) => {
			const lignes = commandes.map((cmd) =>
				`**\`${config.prefix}${cmd.helpname || cmd.name}\`**\n${cmd.description || ' '}`);

			return {
				name: nom,
				embed: new EmbedBuilder()
					.setTitle(`${nom}`)
					.setDescription(`Pour avoir de l’aide sur une commande, utilisez \`${config.prefix}help <commande>\`\nLes paramètres entre \`<...>\` sont obligatoires tandis que ceux entre \`[...]\` sont facultatifs\n\n${lignes.join('\n\n')}`)
					.setColor(config.color)
					.setFooter({ text: bot.user.username })
			};
		});

		const selectMenu = new ActionRowBuilder()
			.addComponents(
				new StringSelectMenuBuilder()
					.setCustomId('categorySelect')
					.setPlaceholder('Choisis une catégorie')
					.addOptions(catagor.map((cat, index) => ({
						label: cat.name,
						value: `category_${index}`,
					})))
			);

		const msg = await message.reply({
			embeds: [catagor[0].embed],
			components: [selectMenu],
			allowedMentions: { repliedUser: false }
		});

		const filter = i => i.user.id === message.author.id;
		const collector = msg.createMessageComponentCollector({ filter, time: 60000 });

		collector.on('collect', async i => {
			if (i.customId === 'categorySelect') {
				const selectedIndex = parseInt(i.values[0].split('_')[1], 10);
				await i.update({ embeds: [catagor[selectedIndex].embed], components: [selectMenu] });
			}
		});

		collector.on('end', () => {
			msg.edit({ components: [] }).catch(() => { });
		});
	},
};
