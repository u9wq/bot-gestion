import { EmbedBuilder } from 'discord.js';
import { denyIfNoPerm } from '#core/perms.js';
import { footerEmbed, notice, send } from '#core/ui.js';
import { roleCible } from '#core/cibles.js';
import { enregistrerPages, vuePage } from '#core/pages.js';

const PAR_PAGE = 30;

enregistrerPages('rolemembers', async ({ guild, arg: roleId, page, config }) => {
	const role = guild.roles.cache.get(roleId);
	if (!role || role.members.size === 0) return null;

	const membres = [...role.members.values()].sort((a, b) => a.displayName.localeCompare(b.displayName));
	const debut = page * PAR_PAGE;

	const embed = new EmbedBuilder()
		.setTitle(`${role.name} · ${membres.length} membre${membres.length > 1 ? 's' : ''}`)
		.setDescription(membres.slice(debut, debut + PAR_PAGE).map((m) => `<@${m.id}>`).join('\n'))
		.setColor(role.color || config.color)
		.setFooter(await footerEmbed(guild, config));

	return { embed, pages: Math.ceil(membres.length / PAR_PAGE) };
});

export const command = {
	name: 'rolemembers',
	helpname: 'rolemembers <@rôle/id>',
	description: "Liste les membres qui ont un rôle",
	help: 'rolemembers <@rôle/id>',
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const role = roleCible(message, args[0]);
		if (!role) {
			return send(message.channel, notice(`Usage : \`${config.prefix}rolemembers <@rôle/id>\``, config.color));
		}

		// Sans chargement complet, role.members ne contient que les membres déjà
		// vus par le bot depuis son démarrage.
		await message.guild.members.fetch().catch(() => { });

		const vue = await vuePage('rolemembers', { guild: message.guild, arg: role.id, config, auteur: message.author.id });
		if (!vue) {
			return send(message.channel, notice(`Personne n'a le rôle ${role}.`, config.color), { allowedMentions: { parse: [] } });
		}

		return message.reply({ ...vue, allowedMentions: { repliedUser: false, parse: [] } });
	},
};
