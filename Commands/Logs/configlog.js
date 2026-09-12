import { ChannelType } from 'discord.js';
import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';
import { TYPES, installer } from '../../Utils/logs.js';
import { readChannels, writeChannels } from '../../Utils/logchannel.js';

/** Désinstallation commune à +configlog off et +presetlogs off. */
export async function desinstaller(guild) {
	const salons = await readChannels(guild.id);
	let supprimes = 0;
	for (const { salon: nom } of Object.values(TYPES)) {
		const salon = guild.channels.cache.get(salons[nom]);
		if (salon?.name === nom) await salon.delete('Logs désactivés').catch(() => { });
		if (salons[nom]) supprimes++;
		delete salons[nom];
	}
	await writeChannels(guild.id, salons);
	return supprimes;
}

export const command = {
	name: 'configlog',
	helpname: 'configlog [id catégorie/off]',
	description: 'Installe tous les salons de logs en une fois',
	help: "configlog [id catégorie/off]\nCrée un salon par type de log, visible seulement par les owners. Sans argument : dans la catégorie des logs existante, ou une catégorie « Logs ». `off` supprime tout.",
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;
		return installerDepuisCommande(message, args, config);
	},
};

/** Partagé avec +presetlogs. */
export async function installerDepuisCommande(message, args, config) {
	if (args[0]?.toLowerCase() === 'off') {
		const n = await desinstaller(message.guild);
		return send(message.channel, notice(n ? `${n} salon${n > 1 ? 's' : ''} de logs désactivé${n > 1 ? 's' : ''}.` : 'Aucun log configuré.', config.color));
	}

	let categorie;
	if (args[0]) {
		categorie = message.guild.channels.cache.get(args[0].replace(/[<#>]/g, ''));
		if (categorie?.type !== ChannelType.GuildCategory) {
			return send(message.channel, notice("Cet identifiant n'est pas celui d'une catégorie.", config.color));
		}
	}

	const resultat = await installer(message.guild, config, Object.keys(TYPES), categorie).catch((error) => ({ erreur: error.message }));
	if (resultat.erreur) {
		return send(message.channel, notice(`Installation impossible : ${resultat.erreur}`, config.color));
	}

	return send(message.channel, notice(
		`Logs installés dans **${resultat.categorie.name}** : ${resultat.crees} salon${resultat.crees > 1 ? 's' : ''} créé${resultat.crees > 1 ? 's' : ''}, ${resultat.reutilises} déjà en place.\n-# Visibles uniquement par les owners.`,
		config.color
	));
}
