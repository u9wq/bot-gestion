import db from "#core/db.js";
import config from '#core/config.js';
import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';

export const command = {
	name: 'setcommand',
	helpname: 'setcommand [perms] [commande]',
	aliases: ['setcmd', 'setcommande'],
	description: "Permet d'ajouter plusieurs commandes à une ou plusieurs permissions",
	help: 'setcommand [perms] [commande]',
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;


		const permLevels = args[0]
			.split(',')
			.map(level => {
				const trimmed = level.trim().toLowerCase();
				if (trimmed === "public") return "public";
				const num = parseInt(trimmed, 10);
				if (!isNaN(num) && num >= 1 && num <= 12) return num;
				return null;
			})
			.filter(level => level !== null);

		const commands = args.slice(1).join(' ').split(',').map(cmd => cmd.trim().toLowerCase());

		if (permLevels.length === 0) {
			return send(message.channel, notice('Aucun niveau valide indiqué.', config.color));
		}

		if (commands.length === 0) {
			return send(message.channel, notice('Aucune commande valide indiquée.', config.color));
		}

		// La validation lit bot.commands plutôt que le disque. L'ancienne version
		// testait cmd.help.name alors que help est une chaîne (donc toujours
		// undefined) et s'appelait sans await (donc toujours truthy) : n'importe
		// quel nom était accepté puis inséré dans cmdperm.
		// bot.commands accepte aussi les alias et exclut d'office les commandes
		// des modules non livrés sur cette instance.
		const inconnues = commands.filter((nom) => !bot.commands.has(nom));

		if (inconnues.length) {
			return send(message.channel, notice(
				`La/Les commande(s) \`${inconnues.join(', ')}\` n'existe(nt) pas.`, config.color
			)).then((m) => setTimeout(() => m.delete().catch(() => { }), 5000));
		}

		// On enregistre le nom canonique : sinon un alias et son nom créeraient
		// deux lignes distinctes dans cmdperm pour la même commande.
		const canoniques = [...new Set(commands.map((nom) => bot.commands.get(nom).name))];

		for (const permLevel of permLevels) {
			for (const command of canoniques) {
				db.get(
					'SELECT * FROM cmdperm WHERE perm = ? AND command = ? AND guild = ?',
					[permLevel, command, message.guild.id],
					(err, row) => {
						if (err) {
							console.error("Erreur lors de la vérification des permissions dans la base de données :", err);
							return;
						}

						if (row) {
							return;
						} else {
							db.run(
								`INSERT INTO cmdperm (perm, command, guild) VALUES (?, ?, ?)`,
								[permLevel, command, message.guild.id],
								(err) => {
									if (err) {
										return;
									}
								}
							);
						}
					}
				);
			}
		}
		send(message.channel, notice(`La/Les commande \`${canoniques.join(', ')}\` a/ont été ajouté à/aux permission \`${permLevels.join(', ')}\`.`, config.color));
	},
}