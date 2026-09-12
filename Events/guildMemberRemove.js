import { AuditLogEvent } from 'discord.js';
import { updateStats } from './updateStats.js';
import { executeurRecent } from '#core/antiraid.js';
import { journaliser } from '../Utils/moderation.js';

export default {
	name: 'guildMemberRemove',
	async execute(member, bot, config) {
		// Sans permission de lire le journal d'audit, l'ancienne version levait
		// une erreur à chaque départ.
		const auteur = await executeurRecent(member.guild, AuditLogEvent.MemberKick, { cible: member.id });

		// Les expulsions faites par le bot sont déjà journalisées par +kick.
		if (auteur && auteur.id !== member.client.user.id) {
			journaliser(member.guild, config, `<@${member.id}> a été expulsé par <@${auteur.id}>`);
		}

		updateStats(member.guild);
	}
};
