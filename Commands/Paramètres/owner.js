import { EmbedBuilder } from 'discord.js';
import db from '#core/db.js';
import { denyIfNoPerm } from '#core/perms.js';
import { notice, send, footerEmbed } from '#core/ui.js';
import { enregistrerPages, vuePage } from '#core/pages.js';

const PAR_PAGE = 20;

/**
 * Liste paginée commune à +owner et +whitelist.
 * Les owners déclarés dans la configuration sont inclus : l'ancienne liste ne
 * montrait que ceux ajoutés par commande.
 */
export function listePersonnes(nom, table, titre, extras = () => []) {
	enregistrerPages(nom, async ({ guild, page, config }) => {
		const enBase = await new Promise((resolve) => {
			db.all(`SELECT id FROM ${table}`, [], (err, rows) => resolve(err ? [] : rows.map((r) => r.id)));
		});
		const fixes = extras(config);
		const ids = [...new Set([...fixes, ...enBase])];
		if (ids.length === 0) return null;

		const debut = page * PAR_PAGE;
		const embed = new EmbedBuilder()
			.setTitle(`${titre} · ${ids.length}`)
			.setDescription(ids.slice(debut, debut + PAR_PAGE).map((id) =>
				`<@${id}> · \`${id}\`${fixes.includes(id) ? ' · configuration' : ''}`
			).join('\n'))
			.setColor(config.color)
			.setFooter(await footerEmbed(guild, config));

		return { embed, pages: Math.ceil(ids.length / PAR_PAGE) };
	});
}

listePersonnes('owner', 'owner', 'Owners', (config) => config.owners || []);

export const command = {
	name: 'owner',
	helpname: 'owner',
	description: 'Affiche la liste des owners',
	help: "owner\nAjouter : +setowner · retirer : +unowner. Les owners marqués « configuration » sont définis dans config.json et ne se retirent pas en jeu.",
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const vue = await vuePage('owner', { guild: message.guild, arg: '-', config, auteur: message.author.id });
		if (!vue) return send(message.channel, notice(`Aucun owner. Ajoutes-en avec \`${config.prefix}setowner <mention/id>\`.`, config.color));

		return message.reply({ ...vue, allowedMentions: { repliedUser: false, parse: [] } });
	},
};
