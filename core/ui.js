/**
 * Construction des panneaux affiches par le bot.
 *
 * Les messages utilisent les Components V2 de Discord plutot que les embeds
 * classiques. La difference tient a la structure : dans un embed, les boutons
 * vivent dans une ligne separee, sous le cadre. Dans un conteneur, ils sont des
 * enfants du cadre lui-meme, au meme titre que le texte ou les separateurs.
 *
 * Contrainte a connaitre : le drapeau MessageFlags.IsComponentsV2 interdit
 * `content` et `embeds` dans le meme message. Les mentions doivent donc etre
 * placees dans un bloc de texte, avec un `allowedMentions` explicite.
 */
import {
	ContainerBuilder,
	SeparatorSpacingSize,
	MessageFlags
} from 'discord.js';
import db from '#core/db.js';

const DEFAULT_ACCENT = 0xED4245;

export function resolveColor(color, fallback = DEFAULT_ACCENT) {
	if (typeof color === 'number') return color;
	if (typeof color === 'string') {
		const hex = parseInt(color.replace('#', ''), 16);
		if (!Number.isNaN(hex)) return hex;
	}
	return fallback;
}

export function accentFor(config, name) {
	if (!config) return undefined;
	const specific = config[`${name}Color`];
	if (typeof specific === 'string' && specific.trim() !== '') return specific;
	return config.color;
}

export function getFooterName(guild, config) {
	return new Promise((resolve) => {
		db.get('SELECT name FROM panelfooter WHERE guild = ?', [guild.id], (err, row) => {
			if (!err && row && row.name) return resolve(row.name);
			if (config?.tfooter && config.tfooter.trim() !== '') return resolve(config.tfooter);
			// Aucun nom configure : pas de footer du tout. C'est l'etat par defaut,
			// panel() ignore un footer vide.
			resolve(null);
		});
	});
}

export function setFooterName(guild, name) {
	return new Promise((resolve, reject) => {
		db.run('INSERT OR REPLACE INTO panelfooter (guild, name) VALUES (?, ?)', [guild.id, name], (err) => {
			if (err) return reject(err);
			resolve();
		});
	});
}

export function clearFooterName(guild) {
	return new Promise((resolve, reject) => {
		db.run('DELETE FROM panelfooter WHERE guild = ?', [guild.id], (err) => {
			if (err) return reject(err);
			resolve();
		});
	});
}

/**
 * Bas de page d'un panneau : exactement le texte choisi avec +setfooter, rien
 * de plus. L'option `updated` ajoutait « MAJ il y a … » ; elle est conservée
 * dans la signature pour ne pas casser les appels, mais n'a plus d'effet.
 */
export async function footerText(guild, config) {
	return getFooterName(guild, config);
}

/**
 * Même règle pour un embed classique. Renvoie de quoi passer directement à
 * setFooter : `null` retire le bas de page quand aucun texte n'est défini.
 */
export async function footerEmbed(guild, config) {
	const name = await getFooterName(guild, config);
	return name ? { text: name } : null;
}

export function panel({ title, body, banner, accent, footer, components = [], accessory }) {
	const container = new ContainerBuilder().setAccentColor(resolveColor(accent));

	if (banner) {
		container.addMediaGalleryComponents(gallery => gallery.addItems(item => item.setURL(banner)));
	}

	const head = [title ? `## ${title}` : null, body || null].filter(Boolean).join('\n');

	if (head && accessory) {
		container.addSectionComponents(section => section
			.addTextDisplayComponents(text => text.setContent(head))
			.setButtonAccessory(accessory));
	} else if (head) {
		container.addTextDisplayComponents(text => text.setContent(head));
	}

	if (components.length) {
		container.addSeparatorComponents(sep => sep.setSpacing(SeparatorSpacingSize.Small).setDivider(true));
		for (const component of components) {
			container.addActionRowComponents(row => row.setComponents(component));
		}
	}

	if (footer) {
		container.addTextDisplayComponents(text => text.setContent(`-# ${footer}`));
	}

	return container;
}

export function notice(body, accent) {
	return new ContainerBuilder()
		.setAccentColor(resolveColor(accent))
		.addTextDisplayComponents(text => text.setContent(body));
}

export const send = (target, container, extra = {}) =>
	target.send({ components: [container], flags: MessageFlags.IsComponentsV2, ...extra });

export const reply = (interaction, container, { ephemeral = false, ...extra } = {}) =>
	interaction.reply({
		components: [container],
		flags: ephemeral
			? MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
			: MessageFlags.IsComponentsV2,
		...extra
	});
