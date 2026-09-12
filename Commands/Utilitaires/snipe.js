import { EmbedBuilder } from 'discord.js';
import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';

export const command = {
	name: 'snipe',
	helpname: 'snipe',
	description: 'Affiche le dernier message supprimé du salon',
	help: "snipe\nSeul le dernier message supprimé depuis le démarrage du bot est gardé, salon par salon.",
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const dernier = bot.deletedMessages?.get(message.channel.id);
		if (!dernier) {
			return send(message.channel, notice('Aucun message supprimé récemment dans ce salon.', config.color));
		}

		const { msg, content, deletedAt } = dernier;
		const pieces = [...(msg.attachments?.values() ?? [])].map((p) => p.url);

		const embed = new EmbedBuilder()
			.setAuthor({ name: msg.author?.tag ?? 'Inconnu', iconURL: msg.author?.displayAvatarURL() })
			// Une description vide est refusée par Discord : un message qui ne
			// contenait qu'une image faisait échouer la commande.
			.setDescription((content || '_Aucun texte_').slice(0, 4000) + (pieces.length ? `\n\n${pieces.join('\n')}` : ''))
			.setColor(config.color)
			.setTimestamp(deletedAt);

		return message.reply({ embeds: [embed], allowedMentions: { repliedUser: false } });
	},
};
