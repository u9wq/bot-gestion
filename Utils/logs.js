import { ChannelType, PermissionFlagsBits } from 'discord.js';
import db from '#core/db.js';
import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';
import { readChannels, writeChannels } from './logchannel.js';

/**
 * Salons de logs : une seule implémentation pour les sept commandes par type,
 * +configlog et +presetlogs.
 *
 * Les sept commandes étaient des copies. Relancée, chacune recréait un salon
 * au lieu de réutiliser le sien, et tapée dans un salon de la catégorie Logs
 * elle y branchait ses logs, même si c'était le salon d'un autre type.
 * Leurs salons n'étaient visibles que du propriétaire, ceux de +configlog des
 * owners : deux règles pour la même chose.
 */
export const TYPES = {
	modlog: { salon: '📁・mod-logs', libelle: 'modération' },
	messagelog: { salon: '📁・message-logs', libelle: 'messages' },
	raidlog: { salon: '📁・raid-logs', libelle: 'antiraid' },
	rolelog: { salon: '📁・role-logs', libelle: 'rôles' },
	voicelog: { salon: '📁・voice-logs', libelle: 'vocal' },
	ticketlog: { salon: '📁・ticket-logs', libelle: 'tickets' },
	boostlog: { salon: '📁・boost-logs', libelle: 'boosts' },
	configlog: { salon: '📁・config-logs', libelle: 'configuration' }
};

async function owners(guild, config) {
	const enBase = await new Promise((resolve) => db.all('SELECT id FROM owner', [], (err, rows) => resolve(err ? [] : rows.map((r) => r.id))));
	const ids = [...new Set([guild.ownerId, ...(config.owners || []), ...enBase])];
	const presents = await Promise.all(ids.map((id) => guild.members.fetch(id).then(() => id).catch(() => null)));
	return presents.filter(Boolean);
}

/** Salons visibles par le bot et les owners seulement. */
async function permissions(guild, config) {
	return [
		{ id: guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
		{ id: guild.client.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks, PermissionFlagsBits.AttachFiles] },
		...(await owners(guild, config)).map((id) => ({ id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory] }))
	];
}

/** Catégorie des logs : celle des salons déjà en place, sinon « Logs », créée au besoin. */
async function categorieLogs(guild, salons) {
	for (const id of Object.values(salons)) {
		const parent = guild.channels.cache.get(id)?.parent;
		if (parent) return parent;
	}
	return guild.channels.cache.find((c) => c.type === ChannelType.GuildCategory && c.name.toLowerCase() === 'logs')
		?? guild.channels.create({ name: 'Logs', type: ChannelType.GuildCategory, permissionOverwrites: [{ id: guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] }] });
}

/** Installe les salons manquants. Renvoie le nombre de salons créés et réutilisés. */
export async function installer(guild, config, types, categorie) {
	const salons = await readChannels(guild.id);
	categorie ??= await categorieLogs(guild, salons);
	const droits = await permissions(guild, config);
	let crees = 0, reutilises = 0;

	for (const type of types) {
		const { salon: nom } = TYPES[type];
		let salon = guild.channels.cache.get(salons[nom]) ?? categorie.children.cache.find((c) => c.name === nom);

		if (salon) {
			reutilises++;
		} else {
			salon = await guild.channels.create({ name: nom, type: ChannelType.GuildText, parent: categorie.id, permissionOverwrites: droits }).catch(() => null);
			if (!salon) continue;
			crees++;
		}
		salons[nom] = salon.id;
	}

	await writeChannels(guild.id, salons);
	return { crees, reutilises, categorie, salons };
}

/** Commande +modlog, +voicelog… */
export function commandeLog(type) {
	const { salon: nom, libelle } = TYPES[type];

	return {
		name: type,
		helpname: `${type} [#salon/off]`,
		description: `Active les logs ${libelle}`,
		help: `${type} [#salon/off]\nSans argument, crée le salon ${nom} dans la catégorie des logs, ou réutilise celui qui existe. Avec un salon, envoie les logs dans ce salon. \`off\` les désactive.\nTout installer d'un coup : +configlog.`,
		run: async (bot, message, args, config) => {
			if (await denyIfNoPerm(message, type, config)) return;

			const guild = message.guild;
			const salons = await readChannels(guild.id);
			const actuel = guild.channels.cache.get(salons[nom]);

			if (args[0]?.toLowerCase() === 'off') {
				if (!salons[nom]) return send(message.channel, notice(`Les logs ${libelle} ne sont pas activés.`, config.color));
				delete salons[nom];
				await writeChannels(guild.id, salons);
				// Le salon n'est supprimé que s'il porte le nom créé par le bot : un
				// salon choisi par l'utilisateur ne doit pas disparaître.
				if (actuel?.name === nom) await actuel.delete('Logs désactivés').catch(() => { });
				return send(message.channel, notice(`Logs ${libelle} désactivés.`, config.color));
			}

			const choisi = message.mentions.channels.first();
			if (choisi) {
				if (!choisi.isTextBased()) return send(message.channel, notice('Choisis un salon textuel.', config.color));
				salons[nom] = choisi.id;
				await writeChannels(guild.id, salons);
				return send(message.channel, notice(`Les logs ${libelle} arrivent maintenant dans <#${choisi.id}>.`, config.color));
			}

			if (actuel) {
				return send(message.channel, notice(`Les logs ${libelle} sont déjà actifs dans <#${actuel.id}>.\n-# \`${config.prefix}${type} off\` pour les désactiver.`, config.color));
			}

			const { salons: apres } = await installer(guild, config, [type]).catch(() => ({ salons: {} }));
			return send(message.channel, notice(
				apres[nom] ? `Logs ${libelle} activés dans <#${apres[nom]}>.` : "Le salon n'a pas pu être créé : vérifie que j'ai la permission de gérer les salons.",
				config.color
			));
		}
	};
}
