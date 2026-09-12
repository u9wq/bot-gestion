import { EmbedBuilder } from 'discord.js';
import db from '#core/db.js';
import { denyIfNoPerm } from '#core/perms.js';
import { footerEmbed } from '#core/ui.js';

export const command = {
	name: 'perms',
	helpname: 'perms',
	description: 'Affiche les rôles et les commandes rattachés à chaque niveau de permission',
	help: "perms\nUn rôle reçoit un niveau avec +setperm, une commande est rattachée à un niveau avec +setcommand.",
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;
		return afficherPerms(message, config);
	},
};

/** Partagé avec +helpall. */
export async function afficherPerms(message, config) {
	const lire = (sql) => new Promise((resolve) => db.all(sql, [message.guild.id], (err, rows) => resolve(err ? [] : rows)));
	const [roles, commandes, publicActif] = await Promise.all([
		lire('SELECT perm, id FROM permissions WHERE guild = ?'),
		lire('SELECT perm, command FROM cmdperm WHERE guild = ?'),
		lire("SELECT statut FROM public WHERE guild = ? AND statut = 'on'")
	]);

	// Seuls les niveaux utilisés sont affichés : l'ancienne version alignait
	// douze champs vides et une image dont le lien avait expiré.
	const niveaux = [...new Set([...roles.map((r) => r.perm), ...commandes.map((c) => c.perm)])]
		.sort((a, b) => (a === 'public' ? -1 : b === 'public' ? 1 : a - b));

	const embed = new EmbedBuilder()
		.setTitle('Permissions')
		.setColor(config.color)
		.setFooter(await footerEmbed(message.guild, config));

	if (niveaux.length === 0) {
		embed.setDescription(
			`Aucun niveau configuré : seuls les owners peuvent utiliser les commandes.\n\n` +
			`1. \`${config.prefix}setperm 1 @Modérateur\` donne le niveau 1 à un rôle\n` +
			`2. \`${config.prefix}setcommand 1 ban,kick,mute\` rattache des commandes au niveau 1`
		);
	}

	for (const niveau of niveaux.slice(0, 25)) {
		const lesRoles = roles.filter((r) => r.perm === niveau).map((r) => `<@&${r.id}>`);
		const lesCommandes = commandes.filter((c) => c.perm === niveau).map((c) => `\`${c.command}\``);
		const titre = niveau === 'public' ? `Public${publicActif.length ? '' : ' (mode public désactivé)'}` : `Niveau ${niveau}`;
		const valeur = [
			niveau === 'public' ? 'Tout le serveur' : (lesRoles.join(' ') || '_aucun rôle_'),
			lesCommandes.join(', ') || '_aucune commande_'
		].join('\n');
		embed.addFields({ name: titre, value: valeur.slice(0, 1024) });
	}

	return message.reply({ embeds: [embed], allowedMentions: { repliedUser: false, parse: [] } });
}
