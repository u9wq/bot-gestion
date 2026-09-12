import { EmbedBuilder } from 'discord.js';
import sendLog from './sendlog.js';
import { resolveColor } from '#core/ui.js';

export default {
	name: 'messageDelete',
	async execute(message, bot, config) {
		if (message.partial || !message.guild) return;

		// Les messages du bot sont ignorés : ses propres notifications effacées
		// (ghostping, avertissements, refus de permission) remplissaient les logs.
		if (message.author?.bot) return;

		bot.deletedMessages ??= new Map();
		bot.deletedMessages.set(message.channel.id, { msg: message, content: message.content, deletedAt: new Date() });

		const pieces = [...message.attachments.values()].map((p) => p.name).join(', ');
		const embed = new EmbedBuilder()
			.setColor(resolveColor(config?.color))
			.setAuthor({ name: message.author?.tag ?? 'Inconnu', iconURL: message.author?.displayAvatarURL() })
			.setDescription(
				`Message de <@${message.author?.id}> supprimé dans <#${message.channel.id}>\n` +
				(message.content ? `\`\`\`\n${message.content.replace(/```/g, 'ʼʼʼ').slice(0, 3800)}\n\`\`\`` : '') +
				(pieces ? `\nFichiers : ${pieces}` : '')
			)
			.setTimestamp();

		sendLog(message.guild, embed, 'messagelog');
	},
};
