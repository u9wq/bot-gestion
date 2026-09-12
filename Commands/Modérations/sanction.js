import { EmbedBuilder } from 'discord.js';
import db from '#core/db.js';
import { denyIfNoPerm } from '#core/perms.js';
import { notice, send, footerEmbed } from '#core/ui.js';
import { utilisateurCible } from '#core/cibles.js';
import { enregistrerPages, vuePage } from '#core/pages.js';

const PAR_PAGE = 5;

export function listeSanctions(guildId, userId) {
	return new Promise((resolve) => {
		// La colonne s'appelle `raison`. L'ancienne requête lisait `reason` :
		// SQLite refusait la requête et la commande ne répondait jamais rien.
		db.all(
			'SELECT id, raison, date FROM sanctions WHERE userId = ? AND guild = ? ORDER BY date DESC',
			[userId, guildId],
			(err, rows) => resolve(err ? [] : rows)
		);
	});
}

enregistrerPages('sanction', async ({ guild, arg: userId, page, config }) => {
	const lignes = await listeSanctions(guild.id, userId);
	if (lignes.length === 0) return null;

	const utilisateur = await guild.client.users.fetch(userId).catch(() => null);
	const pages = Math.ceil(lignes.length / PAR_PAGE);
	const debut = page * PAR_PAGE;

	const embed = new EmbedBuilder()
		.setTitle(`Sanctions de ${utilisateur?.tag ?? userId}`)
		.setDescription(lignes.slice(debut, debut + PAR_PAGE).map((s, i) =>
			`**#${debut + i + 1}** · <t:${Math.floor(new Date(s.date).getTime() / 1000)}:R>\n${s.raison}`
		).join('\n\n') + `\n\n-# ${lignes.length} sanction${lignes.length > 1 ? 's' : ''} · retirer : \`${config.prefix}delsanction <membre> <numéro>\``)
		.setColor(config.color)
		.setFooter(await footerEmbed(guild, config));

	return { embed, pages };
});

export const command = {
	name: 'sanction',
	helpname: 'sanction <mention/id>',
	description: "Affiche l'historique des sanctions d'un membre",
	help: 'sanction <mention/id>\nLes numéros affichés servent à +delsanction.',
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const utilisateur = await utilisateurCible(message, args[0]);
		if (!utilisateur) {
			return send(message.channel, notice(`Usage : \`${config.prefix}sanction <mention/id>\``, config.color));
		}

		const vue = await vuePage('sanction', { guild: message.guild, arg: utilisateur.id, config, auteur: message.author.id });
		if (!vue) {
			return send(message.channel, notice(`<@${utilisateur.id}> n'a aucune sanction.`, config.color), { allowedMentions: { parse: [] } });
		}

		return message.reply({ ...vue, allowedMentions: { repliedUser: false } });
	},
};
