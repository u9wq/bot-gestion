/**
 * Point d'entree unique de l'application.
 *
 * L'ordre des operations est volontaire :
 *   1. construction du client et des collections qui accueilleront les commandes
 *   2. branchement des gestionnaires d'erreurs et des giveaways
 *   3. chargement des commandes, commandes slash et evenements
 *   4. connexion a Discord
 *
 * La connexion vient en dernier : si elle etait lancee avant le chargement,
 * les premiers evenements recus n'auraient aucun ecouteur pour les traiter.
 */
import 'dotenv/config';
import Discord from 'discord.js';
import config, { VERSION } from '#core/config.js';
import { estActif, resumerModules } from '#core/modules.js';

import commandHandler from '#core/handlers/commands.js';
import slashCommandHandler from '#core/handlers/slash.js';
import eventHandler from '#core/handlers/events.js';
import anticrashHandler from '#core/handlers/anticrash.js';
import giveawayHandler from './Handler/giveaways.js';

const bot = new Discord.Client({
	// Liste explicite plutôt que le nombre 3276799 : la valeur est identique,
	// mais on voit ce que le bot demande sans décoder un bitfield.
	// Les trois intents privilégiés doivent être cochés sur le portail
	// développeur, sinon bot.login échoue avec DisallowedIntents.
	intents: [
		Discord.GatewayIntentBits.Guilds,
		Discord.GatewayIntentBits.GuildMembers,               // privilégié
		Discord.GatewayIntentBits.GuildModeration,
		Discord.GatewayIntentBits.GuildExpressions,
		Discord.GatewayIntentBits.GuildIntegrations,
		Discord.GatewayIntentBits.GuildWebhooks,
		Discord.GatewayIntentBits.GuildInvites,
		Discord.GatewayIntentBits.GuildVoiceStates,
		Discord.GatewayIntentBits.GuildPresences,             // privilégié
		Discord.GatewayIntentBits.GuildMessages,
		Discord.GatewayIntentBits.GuildMessageReactions,
		Discord.GatewayIntentBits.GuildMessageTyping,
		Discord.GatewayIntentBits.DirectMessages,
		Discord.GatewayIntentBits.DirectMessageReactions,
		Discord.GatewayIntentBits.DirectMessageTyping,
		Discord.GatewayIntentBits.MessageContent,             // privilégié
		Discord.GatewayIntentBits.GuildScheduledEvents,
		Discord.GatewayIntentBits.AutoModerationConfiguration,
		Discord.GatewayIntentBits.AutoModerationExecution
	],
	partials: [
		Discord.Partials.Channel,
		Discord.Partials.Message,
		Discord.Partials.User,
		Discord.Partials.GuildMember,
		Discord.Partials.Reaction,
		Discord.Partials.ThreadMember,
		Discord.Partials.GuildScheduledEvent
	]
});

bot.commands = new Discord.Collection();
bot.slashCommands = new Discord.Collection();
bot.setMaxListeners(70);

console.log(`[BOT] bot-gestion v${VERSION}`);
resumerModules();

anticrashHandler(bot);

// Le gestionnaire de giveaways pose bot.giveawaysManager, dont dépendent
// gstart/gend/greroll : on le débranche avec le module, jamais seul.
if (estActif('giveaways')) giveawayHandler(bot, config);

// Les écouteurs sont enregistrés avant la connexion, sinon les premiers
// événements reçus par le client n'ont personne pour les traiter.
await commandHandler(bot);
await slashCommandHandler(bot);
await eventHandler(bot);

try {
	await bot.login(process.env.TOKEN);
} catch (error) {
	console.error('');
	console.error('\x1b[31m[!] Connexion à Discord impossible.\x1b[0m');

	if (error.code === 'TokenInvalid' || /token/i.test(error.message)) {
		console.error('  Le TOKEN est absent ou invalide.');
		console.error('  Recopiez-le sur https://discord.com/developers/applications');
		console.error('  (votre application > Bot > Reset Token), puis collez-le');
		console.error('  dans la variable TOKEN du panneau de votre hébergeur.');
	} else if (error.code === 'DisallowedIntents' || /disallowed/i.test(error.message)) {
		console.error('  Les intents privilégiés ne sont pas activés sur votre application.');
		console.error('  Ouvrez https://discord.com/developers/applications > votre application > Bot,');
		console.error('  puis activez les TROIS interrupteurs :');
		console.error('    - PRESENCE INTENT');
		console.error('    - SERVER MEMBERS INTENT');
		console.error('    - MESSAGE CONTENT INTENT');
		console.error('  Redémarrez ensuite le bot.');
	} else {
		console.error('  ' + error.message);
	}

	console.error('');
	process.exit(1);
}
