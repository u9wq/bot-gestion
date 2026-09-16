import { PermissionFlagsBits } from 'discord.js';
import { denyIfNoPerm, estExempt } from '#core/perms.js';
import { notice, send } from '#core/ui.js';
import { lireEcheance, creerRappel, listerRappels, lireRappel, supprimerRappel, planifier } from '../../Utils/rappels.js';

const DUREE_MAX = 10 * 365 * 86400000;
const PAR_PERSONNE = 25;
const TEXTE_MAX = 1500;

const date = (ms) => `<t:${Math.floor(ms / 1000)}:F> (<t:${Math.floor(ms / 1000)}:R>)`;

export const command = {
	name: 'rappel',
	helpname: 'rappel <durée> [#salon] [message]',
	aliases: ['remind', 'timer'],
	description: 'Te mentionne après une durée, avec le message de ton choix',
	help: "rappel <durée> [#salon] [message]\nExemples : rappel 3j Renouveler l'hébergement · rappel 2mois #annonces Fin de la promo · rappel 1an6mois Anniversaire du serveur\nDurée : s, min, h, j, sem, mois, an, combinables (1an2mois). Sans salon, le rappel arrive ici.\nrappel liste · rappel suppr <n°>",
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const p = config.prefix;
		const sous = args[0]?.toLowerCase();

		if (['liste', 'list'].includes(sous)) {
			const rappels = await listerRappels(message.guild.id, message.author.id);
			if (rappels.length === 0) {
				return send(message.channel, notice(`Tu n'as aucun rappel en attente.\n-# Créer : \`${p}rappel 3j <message>\``, config.color));
			}
			const lignes = rappels.slice(0, 20).map((r) =>
				`**n°${r.id}** · <#${r.channel}> · <t:${Math.floor(r.fin / 1000)}:R>\n${(r.message || '_sans message_').slice(0, 80)}`);
			return send(message.channel, notice(
				`**Tes rappels** (${rappels.length})\n\n${lignes.join('\n\n')}\n\n-# Supprimer : \`${p}rappel suppr <n°>\``,
				config.color
			), { allowedMentions: { parse: [] } });
		}

		if (['suppr', 'supprimer', 'delete', 'del'].includes(sous)) {
			const id = parseInt(args[1], 10);
			const rappel = Number.isInteger(id) ? await lireRappel(id) : null;

			// Chacun ne supprime que ses rappels ; les owners peuvent tout nettoyer.
			if (!rappel || rappel.guild !== message.guild.id || (rappel.userId !== message.author.id && !(await estExempt(message.author.id, config)))) {
				return send(message.channel, notice(`Rappel introuvable. Tes rappels : \`${p}rappel liste\``, config.color));
			}

			await supprimerRappel(id);
			return send(message.channel, notice(`Rappel n°${id} supprimé.`, config.color));
		}

		const fin = lireEcheance(args[0]);
		if (!fin) {
			return send(message.channel, notice(
				`Usage : \`${p}rappel <durée> [#salon] [message]\`\n` +
				`Exemples : \`${p}rappel 3j Renouveler l'hébergement\` · \`${p}rappel 2mois #annonces Fin de la promo\`\n` +
				`-# Durée : \`30min\` \`2h\` \`3j\` \`1sem\` \`2mois\` \`1an\`, combinables : \`1an6mois\`. Voir aussi \`${p}rappel liste\`.`,
				config.color
			));
		}

		if (fin - Date.now() < 10000) {
			return send(message.channel, notice('Un rappel doit tomber dans au moins 10 secondes.', config.color));
		}
		if (fin - Date.now() > DUREE_MAX) {
			return send(message.channel, notice('Un rappel ne peut pas dépasser 10 ans.', config.color));
		}

		// Le salon est facultatif : s'il est donné, il se place juste après la durée.
		const idSalon = /^<#(\d{17,20})>$/.exec(args[1] || '')?.[1];
		const salon = idSalon ? message.guild.channels.cache.get(idSalon) : message.channel;
		const texte = args.slice(idSalon ? 2 : 1).join(' ').trim();

		if (!salon?.isTextBased()) {
			return send(message.channel, notice('Ce salon est introuvable ou ne peut pas recevoir de messages.', config.color));
		}

		// Sans ce contrôle, on pourrait faire mentionner quelqu'un par le bot dans
		// un salon qu'on ne voit même pas.
		const droits = salon.permissionsFor(message.member);
		if (!droits?.has(PermissionFlagsBits.ViewChannel) || !droits.has(PermissionFlagsBits.SendMessages)) {
			return send(message.channel, notice(`Tu ne peux pas écrire dans <#${salon.id}> : choisis un autre salon.`, config.color));
		}

		if (texte.length > TEXTE_MAX) {
			return send(message.channel, notice(`Le message du rappel est limité à ${TEXTE_MAX} caractères.`, config.color));
		}

		const enAttente = await listerRappels(message.guild.id, message.author.id);
		if (enAttente.length >= PAR_PERSONNE) {
			return send(message.channel, notice(`Tu as déjà ${PAR_PERSONNE} rappels en attente. Supprimes-en un : \`${p}rappel liste\``, config.color));
		}

		let rappel;
		try {
			rappel = await creerRappel({ guild: message.guild.id, channel: salon.id, userId: message.author.id, message: texte, fin });
		} catch (error) {
			console.error('[RAPPEL] création impossible :', error.message);
			return send(message.channel, notice("Le rappel n'a pas pu être enregistré.", config.color));
		}

		planifier(bot, rappel);

		return send(message.channel, notice(
			`**Rappel n°${rappel.id}** programmé le ${date(fin)}${salon.id !== message.channel.id ? ` dans <#${salon.id}>` : ''}.` +
			(texte ? `\n> ${texte.replace(/\n/g, '\n> ')}` : '') +
			`\n-# Tu seras mentionné. Supprimer : \`${p}rappel suppr ${rappel.id}\``,
			config.color
		), { allowedMentions: { parse: [] } });
	},
};
