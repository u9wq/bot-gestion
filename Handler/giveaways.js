import { EmbedBuilder } from 'discord.js';
import fs from 'node:fs/promises';
import path from 'node:path';
import { Giveaway, GiveawaysManager } from 'discord-giveaways';
import { RACINE } from '#core/config.js';

/*
 * discord-giveaways interprète comme du code le texte placé entre accolades
 * dans un lot ou un bas de page, et certains textes relus dans giveaways.json.
 * La bibliothèque n'est plus mise à jour : on remplace donc ici ces deux
 * endroits. Sa version est figée dans package.json pour que ce remplacement
 * reste valable, et tests/securite.test.js le vérifie.
 */

/** Seules ces variables sont remplacées, le reste du texte est affiché tel quel. */
const VARIABLES = /\{this\.(prize|hostedBy|winnerCount|messageURL)\}/g;

Giveaway.prototype.fillInString = function (texte) {
	if (typeof texte !== 'string') return null;
	return texte.replace(VARIABLES, (_, nom) => String(this[nom])).trim();
};

/**
 * Texte de bas de page « vide ». Discord refuse un bas de page sans aucun
 * caractère : sans ce remplaçant, un serveur qui n'a rien choisi avec
 * +setfooter ne pouvait pas lancer de giveaway du tout.
 */
export const SANS_PIED = '\u200B';

const retirerPiedVide = (embed) => (embed?.data.footer?.text === SANS_PIED ? embed.setFooter(null) : embed);

class GestionnaireGiveaways extends GiveawaysManager {
	/** Le fichier est relu comme de simples données. */
	async getAllGiveaways() {
		const contenu = await fs.readFile(this.options.storage, 'utf8').catch((error) => {
			if (error.code === 'ENOENT') return '[]';
			throw error;
		});
		return JSON.parse(contenu);
	}

	generateMainEmbed(...args) {
		return retirerPiedVide(super.generateMainEmbed(...args));
	}

	generateEndEmbed(...args) {
		return retirerPiedVide(super.generateEndEmbed(...args));
	}

	generateNoValidParticipantsEndEmbed(...args) {
		return retirerPiedVide(super.generateNoValidParticipantsEndEmbed(...args));
	}
}

/**
 * Branche le gestionnaire de giveaways et le récapitulatif de fin de tirage.
 */
export default function giveawayHandler(bot, config, fichier = path.join(RACINE, 'giveaways.json')) {
	bot.giveawaysManager = new GestionnaireGiveaways(bot, {
		storage: fichier,
		updateCountdownEvery: 5000,
		default: {
			botsCanWin: false,
			embedColor: config.color,
			reaction: '🎉'
		}
	});

	bot.giveawaysManager.on('giveawayEnded', async (giveaway, gagnants) => {
		try {
			const salon = await bot.channels.fetch(giveaway.channelId);
			const message = await salon.messages.fetch(giveaway.messageId);

			const reaction = message.reactions.cache.get('🎉');
			let participants = 0;
			if (reaction) {
				const utilisateurs = await reaction.users.fetch();
				participants = utilisateurs.filter((u) => !u.bot).size;
			}

			const fin = Math.floor(giveaway.endAt / 1000);
			const embed = new EmbedBuilder()
				.setTitle(giveaway.prize)
				.setDescription(
					`Fin: <t:${fin}:R> <t:${fin}:F>\n` +
					`Organisé par: ${giveaway.hostedBy?.id || giveaway.hostedBy}\n` +
					`Participants: ${participants}\n` +
					`Gagnant(s): ${gagnants.map((g) => `<@${g.id}>`).join(', ') || 'Aucun'}\n`
				)
				.setColor(config.color);

			await message.edit({ embeds: [embed], components: [] });
		} catch (error) {
			console.error('[GIVEAWAY] impossible de mettre à jour le tirage :', error.message);
		}
	});

	return bot.giveawaysManager;
}
