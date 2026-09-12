import { listeFichiers, importer } from '#core/loader.js';
import { cheminAutorise, categoriePour } from '#core/modules.js';

export default async (bot) => {
	let charges = 0;
	let echecs = 0;
	let ignores = 0;

	for (const fichier of listeFichiers('./Commands')) {
		// Module non livré sur cette instance : le fichier n'est même pas importé.
		if (!cheminAutorise(fichier)) {
			ignores++;
			continue;
		}

		try {
			const { command } = await importer(fichier);

			if (!command?.name || typeof command.run !== 'function') {
				console.warn(`[COMMAND] ignoré (name ou run manquant) : ${fichier}`);
				echecs++;
				continue;
			}

			// La catégorie est portée par la commande plutôt que redécouverte :
			// +help peut ainsi lire bot.commands au lieu de reparcourir le disque
			// et de réimporter les 109 fichiers à chaque appel.
			command.categorie = categoriePour(fichier);

			bot.commands.set(command.name, command);

			for (const alias of command.aliases ?? []) {
				if (alias !== command.name) bot.commands.set(alias, command);
			}

			charges++;
		} catch (error) {
			echecs++;
			console.error(`[COMMAND] échec du chargement de ${fichier} :`, error.message);
		}
	}

	console.log(`[COMMAND] ${charges} commandes chargées${echecs ? `, ${echecs} en échec` : ''}${ignores ? `, ${ignores} hors modules` : ''}`);
};
