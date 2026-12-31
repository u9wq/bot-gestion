import { ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags } from 'discord.js';
import Discord from "discord.js"
import db from "#core/db.js";
import { panel, send, reply, accentFor, footerText } from "#core/ui.js";
import { confessPanel, suggestPanel, refreshPanel } from "../Utils/panels.js";
import { estActif } from "#core/modules.js";
import { checkPermInteraction } from "#core/perms.js";
import { archiverTicket } from "#core/transcript.js";
import { lireTos, ecrireTos, MAX_TEXTE, MAX_TITRE } from "#core/tos.js";
import { menuAide, PREFIXE_MENU as PREFIXE_AIDE } from "../Commands/Informations/help.js";
import { estBoutonPage, gererPage } from "#core/pages.js";

/**
 * Rattachement des identifiants de composants à leur module.
 * Sans ce filtre, un panneau laissé en place par un ancien déploiement
 * continuerait de répondre pour un module que le client n'a pas acheté.
 * Le premier préfixe qui correspond gagne ; un identifiant inconnu passe,
 * pour qu'un composant ajouté plus tard ne soit pas bloqué silencieusement.
 */
const MODULE_PAR_PREFIXE = [
	['confess_', 'utilitaires'],
	['suggest_', 'utilitaires'],
	['cbutton', 'antiraid'],
	['ticket_', 'tickets'],
	['tos_', 'tickets']
];

/** Texte écrit par un membre et publié par le bot : il ne notifie personne. */
const SANS_MENTION = { allowedMentions: { parse: [] } };

function composantAutorise(customId) {
	const entree = MODULE_PAR_PREFIXE.find(([prefixe]) => customId.startsWith(prefixe));
	return entree ? estActif(entree[1]) : true;
}

async function createTicket(interaction, optiontxt, roleIds, config, db) {
	// Accuser réception tout de suite : créer le salon et poster le panneau
	// dépasse souvent les trois secondes accordées, et Discord affichait alors
	// « Échec de l'interaction » alors que le ticket était bien créé.
	await interaction.deferReply({ flags: Discord.MessageFlags.Ephemeral }).catch(() => { });
	const repondre = (texte) => interaction.editReply({ content: texte }).catch(() => { });

	const sujet = `${optiontxt} - ${interaction.user.username}`;
	const existant = interaction.guild.channels.cache.find((c) => c.topic === sujet);
	if (existant) {
		return repondre(`Tu as déjà un ticket ouvert pour ce sujet : ${existant}`);
	}

	const row = await new Promise((resolve) => {
		db.get('SELECT category FROM ticket WHERE guild = ?', [interaction.guild.id], (err, r) => resolve(err ? null : r));
	});
	const category = interaction.guild.channels.cache.get(String(row?.category ?? ''));
	if (!category) {
		return repondre("Les tickets ne sont pas encore configurés : un administrateur doit relancer la commande ticket.");
	}

	const permissionOverwrites = [
		{ id: interaction.guild.roles.everyone.id, deny: ['ViewChannel'] },
		{ id: interaction.client.user.id, allow: ['ViewChannel', 'SendMessages', 'ReadMessageHistory', 'ManageChannels'] },
		{ id: interaction.user.id, allow: ['ViewChannel', 'SendMessages', 'ReadMessageHistory', 'AttachFiles'] },
		...(roleIds || []).filter((id) => interaction.guild.roles.cache.has(id)).map((id) => ({
			id, allow: ['ViewChannel', 'SendMessages', 'ReadMessageHistory', 'AttachFiles']
		}))
	];

	const ticketChannel = await interaction.guild.channels.create({
		name: `ticket-${interaction.user.username}`,
		type: Discord.ChannelType.GuildText,
		topic: sujet,
		parent: category,
		permissionOverwrites
	}).catch((error) => {
		console.error('[TICKET] création impossible :', error.message);
		return null;
	});

	if (!ticketChannel) {
		return repondre("Le ticket n'a pas pu être créé. Préviens un administrateur : le bot manque sans doute de permissions dans la catégorie.");
	}

	db.run('INSERT INTO ticketchannel (channelId) VALUES (?)', [ticketChannel.id], (err) => { if (err) console.error(err); });

	const mentionRoles = (roleIds || []).map((id) => `<@&${id}>`).join(' ');

	const close = new ButtonBuilder()
		.setCustomId('ticket_close')
		.setLabel(config.ticketBoutonFermer)
		.setEmoji('🔒')
		.setStyle(ButtonStyle.Danger);

	await send(ticketChannel, panel({
		title: `Ticket · ${optiontxt}`,
		body: `Ouvert par <@${interaction.user.id}>${mentionRoles ? ` · ${mentionRoles}` : ''}\n\n${config.ticketOuvertTexte}`,
		accent: accentFor(config, 'ticket'),
		accessory: close,
		footer: await footerText(interaction.guild, config)
	}), {
		allowedMentions: { users: [interaction.user.id], roles: roleIds || [] }
	}).catch(() => { });

	return repondre(`Ton ticket est ouvert : ${ticketChannel}`);
}

export default {
	name: 'interactionCreate',
	async execute(interaction, bot, config) {

		if (interaction.isCommand()) {
			const cmd = bot.slashCommands.get(interaction.commandName);
			// La commande peut avoir disparu du bot (module retiré) alors que
			// Discord l'affiche encore : sans cette garde, cmd.run lève une erreur.
			if (!cmd) return;

			const args = [];
			for (let option of interaction.options.data) {
				if (option.type === 1) {
					if (option.name) args.push(option.name);
					option.options?.forEach((x) => {
						if (x.value) args.push(x.value);
					});
				} else if (option.value) args.push(option.value);
			}
			cmd.run(bot, interaction, args, config);
			return;
		}

		if (interaction.customId && !composantAutorise(interaction.customId)) return;

		// Menu de +help : traité ici plutôt que par un collecteur, pour qu'il
		// reste utilisable après une minute et après un redémarrage du bot.
		if (interaction.isStringSelectMenu() && interaction.customId.startsWith(PREFIXE_AIDE)) {
			return menuAide(bot, interaction);
		}

		// Pages de +sanction, +owner, +whitelist, +rolemembers : même principe.
		if (interaction.isButton() && estBoutonPage(interaction.customId)) {
			return gererPage(interaction, config);
		}

		// Edition des conditions de service : le bouton pose par +settos ouvre une
		// modale pre-remplie avec le texte en vigueur.
		if (interaction.customId?.startsWith('tos_') && !(await checkPermInteraction(interaction, 'settos', config))) {
			return interaction.reply({ content: 'Seul le staff peut modifier les conditions.', flags: MessageFlags.Ephemeral }).catch(() => { });
		}

		if (interaction.isButton() && interaction.customId === 'tos_edit') {
			const { titre, texte } = await lireTos(interaction.guild.id);

			const modal = new ModalBuilder()
				.setCustomId('tos_modal')
				.setTitle('Conditions de service');

			const champTitre = new TextInputBuilder()
				.setCustomId('tos_titre')
				.setLabel('Titre')
				.setStyle(TextInputStyle.Short)
				.setMaxLength(MAX_TITRE)
				.setRequired(true)
				.setValue(titre);

			const champTexte = new TextInputBuilder()
				.setCustomId('tos_texte')
				.setLabel('Conditions')
				.setStyle(TextInputStyle.Paragraph)
				.setMaxLength(MAX_TEXTE)
				.setRequired(true)
				.setValue(texte);

			modal.addComponents(
				new ActionRowBuilder().addComponents(champTitre),
				new ActionRowBuilder().addComponents(champTexte)
			);

			return interaction.showModal(modal);
		}

		if (interaction.isModalSubmit() && interaction.customId === 'tos_modal') {
			const titre = interaction.fields.getTextInputValue('tos_titre').trim();
			const texte = interaction.fields.getTextInputValue('tos_texte').trim();

			try {
				await ecrireTos(interaction.guild.id, titre, texte);
			} catch (error) {
				console.error('[TOS] enregistrement impossible :', error.message);
				return interaction.reply({
					content: "Les conditions n'ont pas pu être enregistrées.",
					flags: Discord.MessageFlags.Ephemeral
				});
			}

			return interaction.reply({
				content: `Conditions enregistrées, ${texte.length} caractères. Elles s'affichent avec \`${config.prefix}tos\` dans un ticket.`,
				flags: Discord.MessageFlags.Ephemeral
			});
		}

		if (interaction.isButton() && interaction.customId === 'confess_open') {
			const modal = new ModalBuilder()
				.setCustomId('confess_modal')
				.setTitle('Faire une confession');

			const input = new TextInputBuilder()
				.setCustomId('confess_text')
				.setLabel('Ta confession')
				.setStyle(TextInputStyle.Paragraph)
				.setRequired(true)
				.setMaxLength(2000);

			modal.addComponents(new ActionRowBuilder().addComponents(input));
			return interaction.showModal(modal);
		}

		if (interaction.isModalSubmit() && interaction.customId === 'confess_modal') {
			const confession = interaction.fields.getTextInputValue('confess_text');
			db.get('SELECT channel FROM Confess WHERE guildId = ?', [interaction.guild.id], async (err, row) => {
				if (err || !row || row.channel === 'off') {
					return interaction.reply({ content: "Le salon de confession n'est pas configuré.", flags: Discord.MessageFlags.Ephemeral });
				}
				const confessChannel = interaction.guild.channels.cache.get(row.channel);
				if (!confessChannel) {
					return interaction.reply({ content: "Le salon de confession est introuvable.", flags: Discord.MessageFlags.Ephemeral });
				}

				const confessionNumber = await new Promise((resolve) => {
					db.get('SELECT COUNT(*) as count FROM confesslogs WHERE guildId = ?', [interaction.guild.id], (err2, row2) => {
						if (!err2 && row2) return resolve(row2.count + 1);
						resolve(1);
					});
				});

				db.run('INSERT INTO confesslogs (guildId, userId, message) VALUES (?, ?, ?)', [interaction.guild.id, interaction.user.id, confession]);

				await send(confessChannel, panel({
					title: `${config.confessCarteTitre || 'Confession'} #${confessionNumber}`,
					body: confession,
					accent: accentFor(config, 'confess'),
					footer: await footerText(interaction.guild, config, { updated: false })
				}), SANS_MENTION);

				await refreshPanel(
					confessChannel,
					interaction.client.user.id,
					'confess_open',
					await confessPanel(interaction.guild, config)
				);
			});
		}

		if (interaction.isButton() && interaction.customId === 'cbutton') {
			// Le bouton ne répondait jamais : Discord affichait « Échec de
			// l'interaction » à chaque vérification, même réussie, et plantait si le
			// rôle n'était pas configuré.
			const row = await new Promise((resolve) => {
				db.get('SELECT id FROM captcha WHERE guild = ?', [interaction.guild.id], (err, r) => resolve(err ? null : r));
			});
			const role = row && interaction.guild.roles.cache.get(row.id);
			const repondre = (content) => interaction.reply({ content, flags: MessageFlags.Ephemeral }).catch(() => { });

			if (!role) return repondre("La vérification n'est pas configurée. Préviens un administrateur.");
			if (interaction.member.roles.cache.has(role.id)) return repondre('Tu es déjà vérifié.');

			const ajoute = await interaction.member.roles.add(role, 'Captcha').then(() => true).catch(() => false);
			return repondre(ajoute ? 'Vérification réussie, bienvenue !' : "La vérification a échoué : le rôle du bot est sans doute placé sous le rôle à donner. Préviens un administrateur.");
		}

		if (interaction.isButton() && interaction.customId === 'suggest_open') {
			const cooldown = await new Promise((resolve) => {
				db.get('SELECT lastSuggest FROM suggestcooldown WHERE userId = ? AND guildId = ?',
					[interaction.user.id, interaction.guild.id], (err, row) => resolve(row));
			});

			if (cooldown) {
				const elapsed = Date.now() - parseInt(cooldown.lastSuggest);
				const limit = 12 * 60 * 60 * 1000;
				if (elapsed < limit) {
					const remaining = limit - elapsed;
					const unlockTimestamp = Math.floor((Date.now() + remaining) / 1000);
					return interaction.reply({
						content: `Tu pourras refaire une suggestion <t:${unlockTimestamp}:R>.`,
						flags: Discord.MessageFlags.Ephemeral
					});
				}
			}

			const modal = new ModalBuilder()
				.setCustomId('suggest_modal')
				.setTitle('Faire une suggestion');

			const input = new TextInputBuilder()
				.setCustomId('suggest_text')
				.setLabel('Ta suggestion')
				.setStyle(TextInputStyle.Paragraph)
				.setRequired(true)
				.setMaxLength(2000);

			modal.addComponents(new ActionRowBuilder().addComponents(input));
			return interaction.showModal(modal);
		}

		if (interaction.isModalSubmit() && interaction.customId === 'suggest_modal') {
			const suggestion = interaction.fields.getTextInputValue('suggest_text');
			db.get('SELECT channel FROM Suggest WHERE guildId = ?', [interaction.guild.id], async (err, row) => {
				if (err || !row || row.channel === 'off') {
					return interaction.reply({ content: "Le salon de suggestion n'est pas configuré.", flags: Discord.MessageFlags.Ephemeral });
				}
				const suggestChannel = interaction.guild.channels.cache.get(row.channel);
				if (!suggestChannel) {
					return interaction.reply({ content: "Le salon de suggestion est introuvable.", flags: Discord.MessageFlags.Ephemeral });
				}

				const sentMsg = await send(suggestChannel, panel({
					title: config.suggestCarteTitre || 'Suggestion',
					body: `De <@${interaction.user.id}>
${suggestion}`,
					accent: accentFor(config, 'suggest'),
					footer: await footerText(interaction.guild, config, { updated: false })
				}), SANS_MENTION);

				await sentMsg.react('✅');
				await sentMsg.react('❌');

				await refreshPanel(
					suggestChannel,
					interaction.client.user.id,
					'suggest_open',
					await suggestPanel(interaction.guild, config)
				);

				db.run('INSERT OR REPLACE INTO suggestcooldown (userId, guildId, lastSuggest) VALUES (?, ?, ?)',
					[interaction.user.id, interaction.guild.id, Date.now().toString()]);

				await interaction.reply({ content: 'Ta suggestion a été envoyée.', flags: Discord.MessageFlags.Ephemeral });
			});
		}

		if (interaction.isButton() && interaction.customId === 'ticket_close') {
			// Le bouton herite des droits de la commande +close : sans ce controle,
			// le client qui a ouvert le ticket pouvait le supprimer lui-meme.
			if (!(await checkPermInteraction(interaction, 'close', config))) {
				return interaction.reply({
					content: "Seul le staff peut fermer ce ticket.",
					flags: Discord.MessageFlags.Ephemeral
				});
			}

			// Accuser reception avant tout : la collecte de l'historique depasse
			// facilement les trois secondes accordees a une interaction, et une
			// reponse apres la suppression du salon echouerait.
			await interaction.reply({
				content: 'Fermeture du ticket, archivage de la conversation…',
				flags: Discord.MessageFlags.Ephemeral
			}).catch(() => { });

			const salon = interaction.channel;
			await archiverTicket(salon, interaction.user, config);

			db.run('DELETE FROM ticketchannel WHERE channelId = ?', [salon.id], (err) => {
				if (err) console.error(err);
			});

			return salon.delete().catch(() => { });
		}

		if (interaction.isStringSelectMenu() && interaction.customId === 'ticket_select') {
			const optionId = interaction.values[0];

			// Discord garde le choix affiché dans le menu : sans remise à zéro, le
			// membre ne pouvait pas rechoisir la même catégorie sans recharger.
			interaction.message.edit({ components: interaction.message.components }).catch(() => { });

			db.get('SELECT * FROM ticketoptions WHERE id = ? AND guild = ?', [optionId, interaction.guild.id], async (err, opt) => {
				if (err || !opt) {
					return interaction.reply({ content: 'Option invalide.', flags: Discord.MessageFlags.Ephemeral });
				}

				db.all('SELECT * FROM ticketsuboptions WHERE guild = ? AND parentId = ?', [interaction.guild.id, opt.id], async (err2, subRows) => {
					if (err2) console.error(err2);

					if (subRows && subRows.length > 0) {
						const subMenu = new Discord.StringSelectMenuBuilder()
							.setCustomId(`ticket_sub_select_${opt.id}`)
							.setPlaceholder(config.ticketSousMenuPlaceholder || 'Sélectionne une sous-catégorie')
							.addOptions(subRows.map(sub => ({ label: sub.label, value: String(sub.id) })));

						return reply(interaction, panel({
							title: opt.label,
							body: config.ticketSousMenuTexte || 'Sélectionnez une sous-catégorie pour votre ticket.',
							accent: accentFor(config, 'ticket'),
							components: [subMenu]
						}), { ephemeral: true });
					}

					const roleIds = opt.roles ? opt.roles.split(',').filter(Boolean) : [];
					await createTicket(interaction, opt.label, roleIds, config, db);
				});
			});
		}

		if (interaction.isStringSelectMenu() && interaction.customId.startsWith('ticket_sub_select_')) {
			const optId = interaction.customId.split('_').pop();
			const subId = interaction.values[0];

			db.get('SELECT * FROM ticketoptions WHERE id = ? AND guild = ?', [optId, interaction.guild.id], async (err, opt) => {
				if (err || !opt) {
					return interaction.reply({ content: 'Option invalide.', flags: Discord.MessageFlags.Ephemeral });
				}

				db.get('SELECT * FROM ticketsuboptions WHERE id = ? AND guild = ?', [subId, interaction.guild.id], async (err2, sub) => {
					if (err2 || !sub) {
						return interaction.reply({ content: 'Sous-catégorie invalide.', flags: Discord.MessageFlags.Ephemeral });
					}

					const parentRoles = opt.roles ? opt.roles.split(',').filter(Boolean) : [];
					const subRoles = sub.roles ? sub.roles.split(',').filter(Boolean) : [];
					const roleIds = [...new Set([...parentRoles, ...subRoles])];

					const optiontxt = `${opt.label} - ${sub.label}`;
					await createTicket(interaction, optiontxt, roleIds, config, db);
				});
			});
		}
	}
};