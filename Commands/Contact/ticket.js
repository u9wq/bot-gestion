import { ChannelType, StringSelectMenuBuilder } from 'discord.js';
import db from '#core/db.js';
import { denyIfNoPerm } from '#core/perms.js';
import { panel, notice, send, accentFor, footerText } from '#core/ui.js';

const lire = (sql, params) => new Promise((resolve) => db.all(sql, params, (err, rows) => resolve(err ? [] : rows)));

export const command = {
	name: 'ticket',
	helpname: 'ticket [id catégorie]',
	description: 'Publie le panneau de tickets dans ce salon',
	help: "ticket [id catégorie]\nLes tickets s'ouvriront dans la catégorie donnée. Sans identifiant : la dernière catégorie choisie, ou à défaut celle du salon courant.\nCréer les choix du menu d'abord : +ticketoption add <nom>.",
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const options = await lire('SELECT id, label FROM ticketoptions WHERE guild = ? ORDER BY id', [message.guild.id]);
		if (options.length === 0) {
			return send(message.channel, notice(
				`Aucun choix de ticket n'existe encore.\n1. \`${config.prefix}ticketoption add Commande\` crée un choix\n2. \`${config.prefix}ticket\` publie le panneau`,
				config.color
			));
		}

		// Avant, l'identifiant de catégorie était obligatoire à chaque
		// republication, même pour simplement changer une couleur.
		const [enregistree] = await lire('SELECT category FROM ticket WHERE guild = ?', [message.guild.id]);
		const categorie = args[0]
			? message.guild.channels.cache.get(args[0])
			: message.guild.channels.cache.get(enregistree?.category) || message.channel.parent;

		if (!categorie || categorie.type !== ChannelType.GuildCategory) {
			return send(message.channel, notice(
				args[0] ? "Cet identifiant n'est pas celui d'une catégorie." : `Précise la catégorie où ouvrir les tickets : \`${config.prefix}ticket <id catégorie>\``,
				config.color
			));
		}

		db.run('INSERT OR REPLACE INTO ticket (guild, category) VALUES (?, ?)', [message.guild.id, categorie.id]);

		// Un menu Discord accepte 25 choix au plus : au-delà, l'envoi échouait.
		const menu = new StringSelectMenuBuilder()
			.setCustomId('ticket_select')
			.setPlaceholder(config.ticketMenuPlaceholder || 'Sélectionne une catégorie')
			.addOptions(options.slice(0, 25).map((opt) => ({ label: opt.label.slice(0, 100), value: String(opt.id) })));

		await send(message.channel, panel({
			banner: config.ticketBanner,
			title: config.titre?.trim() || null,
			body: config.description,
			accent: accentFor(config, 'ticket'),
			components: [menu],
			footer: await footerText(message.guild, config)
		}));

		await message.delete().catch(() => { });

		if (options.length > 25) {
			send(message.channel, notice(`Seuls les 25 premiers choix sont affichés : Discord n'en accepte pas plus dans un menu.`, config.color));
		}
	}
};
