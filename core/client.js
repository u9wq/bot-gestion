import Discord from 'discord.js';

/**
 * Options du client Discord.
 *
 * Elles sont à part d'index.js, qui se connecte dès qu'on l'importe, pour que
 * les tests vérifient exactement celles que le bot utilise.
 */
export const OPTIONS_CLIENT = {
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
	],
	// Sans consigne, Discord notifie tout ce qui est écrit dans un message du
	// bot, @everyone et rôles compris, même quand le texte vient d'un membre.
	// Par défaut le bot ne mentionne donc que des personnes ; un message qui
	// doit notifier un rôle le demande lui-même (ouverture d'un ticket, +say).
	allowedMentions: { parse: ['users'], repliedUser: true }
};
