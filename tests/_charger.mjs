/**
 * Charge commandes, commandes slash et événements hors connexion Discord,
 * puis décrit ce qui a été retenu. Sortie JSON sur stdout.
 *
 * Appelé en sous-processus par les tests : le registre de modules ESM est mis
 * en cache par processus, donc deux valeurs de MODULES dans le même processus
 * donneraient le même résultat.
 *
 * On construit un vrai Discord.Client (sans login) plutôt qu'un objet factice :
 * le handler d'événements appelle bot.on(), et un client réel fait donc aussi
 * office de vérification que chaque fichier d'Events s'importe et s'attache.
 */
import Discord from 'discord.js';
import commandHandler from '#core/handlers/commands.js';
import slashCommandHandler from '#core/handlers/slash.js';
import eventHandler from '#core/handlers/events.js';
import { modulesActifs, libellesActifs } from '#core/modules.js';

const bot = new Discord.Client({ intents: [] });
bot.commands = new Discord.Collection();
bot.slashCommands = new Discord.Collection();
bot.setMaxListeners(70);

const noms = new Set();
const alias = new Set();
const collisions = [];

// On intercepte l'enregistrement pour détecter les collisions de noms et
// d'alias, que bot.commands.set() masque en écrasant l'entrée précédente.
const setOriginal = bot.commands.set.bind(bot.commands);
bot.commands.set = (cle, valeur) => {
	if (noms.has(cle) || alias.has(cle)) collisions.push(cle);
	(cle === valeur.name ? noms : alias).add(cle);
	return setOriginal(cle, valeur);
};

const journal = [];
const logOriginal = console.log;
console.log = (...args) => journal.push(args.join(' '));

await commandHandler(bot);
await slashCommandHandler(bot);
await eventHandler(bot);

console.log = logOriginal;

// Regroupement par catégorie, tel que +help le fera (hors filtre de permissions).
const parCategorie = {};
const vues = new Set();
for (const cmd of bot.commands.values()) {
	if (vues.has(cmd.name)) continue;
	vues.add(cmd.name);
	const c = cmd.categorie || 'SANS-CATEGORIE';
	(parCategorie[c] ??= []).push(cmd.name);
}

const evenements = [...new Set(bot.eventNames())].sort();

process.stdout.write(JSON.stringify({
	modules: modulesActifs(),
	ordreHelp: libellesActifs(),
	categories: Object.fromEntries(
		Object.entries(parCategorie).map(([k, v]) => [k, v.length])
	),
	nbCommandes: noms.size,
	nbAlias: alias.size,
	noms: [...noms].sort(),
	collisions,
	slash: [...bot.slashCommands.keys()].sort(),
	evenements,
	journal
}));
process.exit(0);
