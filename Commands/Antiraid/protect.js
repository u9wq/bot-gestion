import { EmbedBuilder } from 'discord.js';
import db from '#core/db.js';
import { denyIfNoPerm } from '#core/perms.js';
import { footerEmbed } from '#core/ui.js';
import { MODULES, protections } from '#core/antiraid.js';

function detail(nom, p) {
	if (nom === 'antispam') {
		const fenetre = p.sous >= 1000 ? p.sous : (p.sous || 10) * 1000;
		return ` · ${p.nombremessage || 3} msg / ${Math.round(fenetre / 1000)} s`;
	}
	if (nom === 'antilink') return p.type === 'invite' ? ' · invitations' : ' · tous les liens';
	if (nom === 'antitoken') return ` · moins de ${p.antitokenjours || 7} j`;
	return '';
}

export const command = {
	name: 'protect',
	helpname: 'protect',
	aliases: ['secur'],
	description: "Affiche l'état de toutes les protections et leur sanction",
	help: "protect\nVue d'ensemble de l'antiraid. Chaque protection s'active avec sa commande, par exemple `antiban on`, et sa sanction se règle avec `punish`.",
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const p = await protections(message.guild.id);
		const sanctions = await new Promise((resolve) => {
			db.all('SELECT module, punition FROM punish WHERE guild = ?', [message.guild.id], (err, rows) => {
				resolve(Object.fromEntries((rows || []).map((r) => [r.module, r.punition])));
			});
		});

		const lignes = Object.entries(MODULES).map(([nom, { libelle, defaut }]) => {
			const actif = Boolean(p[nom]);
			const sanction = sanctions[nom] || defaut;
			return `${actif ? '✅' : '❌'} **${libelle}**${actif ? detail(nom, p) : ''} · \`${config.prefix}${nom}\` · sanction \`${sanction}\``;
		});

		const embed = new EmbedBuilder()
			.setTitle('Protections')
			.setDescription(
				lignes.join('\n') +
				`\n\n-# Les owners, la whitelist et le propriétaire du serveur ne sont jamais sanctionnés. Sanction : \`${config.prefix}punish <module> <ban/kick/derank/timeout>\``
			)
			.setColor(config.color)
			.setFooter(await footerEmbed(message.guild, config));

		return message.reply({ embeds: [embed], allowedMentions: { repliedUser: false } });
	},
};
