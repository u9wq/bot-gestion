import { ButtonBuilder, ButtonStyle } from 'discord.js';
import { denyIfNoPerm } from '#core/perms.js';
import { panel, notice, send, accentFor } from '#core/ui.js';
import { lireTos, effacerTos, TITRE_DEFAUT } from '#core/tos.js';

export const command = {
	name: 'settos',
	helpname: 'settos [reset]',
	aliases: ['tosconfig'],
	description: 'Permet de modifier les conditions de service',
	help: "settos [reset]\nAffiche un bouton qui ouvre une fenêtre d'édition, pré-remplie avec les conditions en vigueur.\n`reset` revient au texte par défaut.",
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		if (args[0] && args[0].toLowerCase() === 'reset') {
			await effacerTos(message.guild.id);
			return send(message.channel, notice(
				'Les conditions de service reviennent au texte par défaut.',
				config.color
			));
		}

		const { titre, texte, personnalise } = await lireTos(message.guild.id);

		// Une fenêtre modale ne peut s'ouvrir que depuis une interaction, jamais
		// depuis un message : d'où ce bouton intermédiaire.
		const bouton = new ButtonBuilder()
			.setCustomId('tos_edit')
			.setLabel('Modifier les conditions')
			.setStyle(ButtonStyle.Primary);

		const etat = personnalise
			? `Version personnalisée, ${texte.length} caractères.`
			: `Texte par défaut, ${texte.length} caractères.`;

		return send(message.channel, panel({
			title: titre || TITRE_DEFAUT,
			body: `${etat}\n\nLe bouton ouvre une fenêtre d'édition pré-remplie. Pour revenir au texte d'origine : \`${config.prefix}settos reset\``,
			accent: accentFor(config, 'ticket'),
			accessory: bouton
		}));
	}
};
