import { EmbedBuilder } from 'discord.js';
import { denyIfNoPerm } from '#core/perms.js';
import { footerEmbed, notice, send } from '#core/ui.js';
import { utilisateurCible } from '#core/cibles.js';

export const command = {
	name: 'userinfo',
	helpname: 'userinfo [mention/id]',
	description: "Affiche les informations d'un membre",
	help: 'userinfo [mention/id]\nSans argument, affiche tes propres informations.',
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const utilisateur = args[0] ? await utilisateurCible(message, args[0]) : message.author;
		if (!utilisateur) {
			return send(message.channel, notice(`Usage : \`${config.prefix}userinfo [mention/id]\``, config.color));
		}

		// Une personne absente du serveur a un compte mais pas de fiche membre :
		// avant, la commande plantait sur elle.
		const membre = await message.guild.members.fetch(utilisateur.id).catch(() => null);
		const secondes = (ms) => Math.floor(ms / 1000);

		const roles = membre
			? membre.roles.cache.filter((r) => r.id !== message.guild.id).sort((a, b) => b.position - a.position).map((r) => `<@&${r.id}>`)
			: [];
		let listeRoles = roles.join(' ') || 'Aucun';
		if (listeRoles.length > 1000) listeRoles = roles.slice(0, 30).join(' ') + ` … et ${roles.length - 30} autres`;

		const embed = new EmbedBuilder()
			.setTitle(utilisateur.tag)
			.setThumbnail(utilisateur.displayAvatarURL({ size: 1024 }))
			.setColor(config.color)
			.addFields(
				{ name: 'Identifiant', value: utilisateur.id, inline: true },
				{ name: 'Surnom', value: membre?.nickname || 'Aucun', inline: true },
				{ name: 'Bot', value: utilisateur.bot ? 'Oui' : 'Non', inline: true },
				{ name: 'Compte créé', value: `<t:${secondes(utilisateur.createdTimestamp)}:R>`, inline: true },
				{ name: 'Arrivé sur le serveur', value: membre ? `<t:${secondes(membre.joinedTimestamp)}:R>` : "N'est pas sur le serveur", inline: true },
				{ name: `Rôles (${roles.length})`, value: listeRoles, inline: false }
			)
			.setFooter(await footerEmbed(message.guild, config));

		return message.reply({ embeds: [embed], allowedMentions: { repliedUser: false } });
	},
};
