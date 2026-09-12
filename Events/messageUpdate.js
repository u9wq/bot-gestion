import { EmbedBuilder } from 'discord.js';
import sendLog from './sendlog.js';
import { resolveColor } from '#core/ui.js';

const bloc = (texte) => texte ? `\`\`\`\n${texte.replace(/```/g, 'ʼʼʼ').slice(0, 1800)}\n\`\`\`` : '_vide_';

export default {
	name: 'messageUpdate',
	async execute(oldMessage, newMessage, bot, config) {
		if (oldMessage.partial || newMessage.partial || !newMessage.guild) return;
		if (newMessage.author?.bot || oldMessage.content === newMessage.content) return;

		// Contenus tronqués : au-delà de 4096 caractères, Discord refusait
		// l'embed et la modification d'un long message n'était pas journalisée.
		const embed = new EmbedBuilder()
			.setColor(resolveColor(config?.color))
			.setAuthor({ name: newMessage.author?.tag ?? 'Inconnu', iconURL: newMessage.author?.displayAvatarURL() })
			.setDescription(`Message de <@${newMessage.author?.id}> modifié dans <#${newMessage.channel.id}> · [voir](${newMessage.url})\n**Avant**\n${bloc(oldMessage.content)}\n**Après**\n${bloc(newMessage.content)}`)
			.setTimestamp();

		sendLog(newMessage.guild, embed, 'messagelog');
	},
};
