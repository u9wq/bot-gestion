import { ApplicationCommandOptionType } from 'discord.js';
import db from '#core/db.js';
import { estExempt } from '#core/perms.js';
import { panel, notice, send, reply, accentFor, footerText } from '#core/ui.js';

/**
 * Commande ouverte a tout le serveur : c'est le client qui laisse l'avis, pas
 * le staff. Elle n'est donc pas passee par checkPerm, qui refuserait par
 * defaut. Les garde-fous sont ailleurs : blacklist, delai entre deux avis, et
 * un compteur incremente en une seule requete pour que deux avis simultanes ne
 * recoivent pas le meme numero.
 */

function estBlacklist(userId) {
	return new Promise((resolve) => {
		db.get('SELECT id FROM blacklist WHERE id = ?', [userId], (err, row) => resolve(!!row));
	});
}

function dernierAvis(userId, guildId) {
	return new Promise((resolve) => {
		db.get(
			'SELECT lastVouch FROM vouchcooldown WHERE userId = ? AND guildId = ?',
			[userId, guildId],
			(err, row) => resolve(row ? parseInt(row.lastVouch, 10) : 0)
		);
	});
}

/**
 * Incremente et lit le compteur dans la meme requete.
 *
 * La version precedente lisait le total puis l'incrementait separement : deux
 * personnes qui validaient en meme temps repartaient du meme nombre et leurs
 * deux avis s'affichaient sous le meme numero.
 */
function numeroSuivant(guildId) {
	return new Promise((resolve, reject) => {
		db.get(
			`INSERT INTO vouch (guild, total) VALUES (?, 1)
			 ON CONFLICT(guild) DO UPDATE SET total = total + 1
			 RETURNING total`,
			[guildId],
			(err, row) => (err ? reject(err) : resolve(row?.total ?? 1))
		);
	});
}

export const command = {
	name: 'vouch',
	description: 'Permet de vouch',
	dm_permission: false,
	options: [
		{
			type: ApplicationCommandOptionType.String,
			name: 'service',
			description: 'Le service',
			required: true
		},
		{
			type: ApplicationCommandOptionType.String,
			name: 'avis',
			description: 'Votre avis',
			required: true
		},
		{
			type: ApplicationCommandOptionType.String,
			name: 'note',
			description: 'Note sur 5',
			required: true,
			choices: [
				{ name: '1 / 5', value: '1' },
				{ name: '2 / 5', value: '2' },
				{ name: '3 / 5', value: '3' },
				{ name: '4 / 5', value: '4' },
				{ name: '5 / 5', value: '5' },
			]
		},
	],
	run: async (bot, interaction, args, config) => {
		const accent = accentFor(config, 'vouch');

		// Sans ce filet, la moindre erreur laisse « L'application n'a pas
		// repondu » a l'ecran, sans rien dans les logs cote client.
		const repondre = (container, ephemeral = false) =>
			reply(interaction, container, { ephemeral }).catch((err) => {
				console.error('[VOUCH] reponse impossible :', err.message);
			});

		try {
			const service = interaction.options.getString('service');
			const avis = interaction.options.getString('avis');
			const note = interaction.options.getString('note');
			const guildId = interaction.guild.id;
			const userId = interaction.user.id;

			if (await estBlacklist(userId)) {
				return repondre(notice("Tu ne peux pas laisser d'avis sur ce serveur.", accent), true);
			}

			// Le staff n'est pas soumis au delai : il doit pouvoir verifier le
			// rendu apres chaque changement de couleur ou de banniere.
			const heures = Number(config.vouchDelai);
			const limite = Number.isFinite(heures) && heures > 0 ? heures * 3600000 : 0;

			if (limite && !(await estExempt(userId, config))) {
				const ecoule = Date.now() - (await dernierAvis(userId, guildId));
				if (ecoule < limite) {
					const libre = Math.floor((Date.now() + (limite - ecoule)) / 1000);
					return repondre(notice(`Tu pourras laisser un nouvel avis <t:${libre}:R>.`, accent), true);
				}
			}

			const total = await numeroSuivant(guildId);

			const salon = await new Promise((resolve) => {
				db.get('SELECT channel FROM vouchchannel WHERE guild = ?', [guildId], (err, row) => {
					resolve(err || !row ? null : row.channel);
				});
			});

			const quote = avis.split('\n').map(line => `> ${line}`).join('\n');

			const carte = panel({
				banner: config.vouchBanner,
				title: `${config.vouchTitre} #${total}`,
				body: `Note ${note}/5 · <@${userId}> · service \`${service}\`\n${quote}`,
				accent,
				footer: await footerText(interaction.guild, config, { updated: false })
			});

			const cible = salon ? interaction.guild.channels.cache.get(salon) : null;
			let publie = false;

			if (cible) {
				const envoye = await send(cible, carte, { allowedMentions: { parse: [] } }).catch(() => null);
				if (envoye) {
					publie = true;
					await repondre(notice(`Merci, ton avis a été publié dans <#${cible.id}>.`, accent), true);
				}
			}

			if (!publie) await repondre(carte);

			// Enregistre apres coup : un avis refuse ou perdu ne doit pas
			// consommer le delai d'attente.
			db.run(
				'INSERT OR REPLACE INTO vouchcooldown (userId, guildId, lastVouch) VALUES (?, ?, ?)',
				[userId, guildId, Date.now().toString()],
				(err) => { if (err) console.error('[VOUCH] cooldown non enregistre :', err.message); }
			);
		} catch (error) {
			console.error('[VOUCH] echec :', error);
			if (!interaction.replied && !interaction.deferred) {
				await repondre(notice("Ton avis n'a pas pu être enregistré, réessaie dans un instant.", accent), true);
			}
		}
	}
};
