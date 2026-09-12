export default {
	name: 'guildCreate',
	async execute(guild, bot, config) {
		// Le bot est mono-serveur : il quitte toute autre guilde où on l'invite.
		// On journalise avant de partir : sans ce message, un GUILD_ID mal saisi
		// fait quitter le serveur du client sans qu'il comprenne pourquoi.
		if (guild.id !== config.guildId) {
			console.warn(
				`\x1b[33m[GUILD] Départ de "${guild.name}" (${guild.id}) : ` +
				`ce bot est configuré pour le serveur ${config.guildId} uniquement.\x1b[0m`
			);
			console.warn('        Corrigez GUILD_ID dans le panneau si ce départ est une erreur.');
			await guild.leave().catch(() => { });
		}
	}
};
