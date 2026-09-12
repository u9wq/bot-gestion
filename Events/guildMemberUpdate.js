import { AuditLogEvent, EmbedBuilder } from 'discord.js';
import sendLog from './sendlog.js';
import { resolveColor } from '#core/ui.js';
import { protections, executeurRecent, estProtege, sanctionner } from '#core/antiraid.js';

function journal(member, config, texte, type) {
	const embed = new EmbedBuilder()
		.setColor(resolveColor(config?.color))
		.setDescription(texte)
		.setTimestamp();
	sendLog(member.guild, embed, type);
}

export default {
	name: 'guildMemberUpdate',
	async execute(oldMember, newMember, bot, config) {
		// Timeouts et boosts d'abord : l'ancienne version sortait dès que le
		// nombre de rôles ne changeait pas, donc un timeout n'était jamais
		// journalisé.
		if (oldMember.communicationDisabledUntilTimestamp !== newMember.communicationDisabledUntilTimestamp) {
			journal(newMember, config, newMember.isCommunicationDisabled()
				? `<@${newMember.id}> a été exclu temporairement jusqu'au <t:${Math.floor(newMember.communicationDisabledUntilTimestamp / 1000)}:F>`
				: `<@${newMember.id}> n'est plus exclu temporairement`, 'modlog');
		}

		if (!oldMember.premiumSince && newMember.premiumSince) {
			journal(newMember, config, `<@${newMember.id}> a boosté le serveur`, 'boostlog');
		} else if (oldMember.premiumSince && !newMember.premiumSince) {
			journal(newMember, config, `<@${newMember.id}> a retiré son boost`, 'boostlog');
		}

		const ajoutes = newMember.roles.cache.filter((r) => !oldMember.roles.cache.has(r.id));
		const retires = oldMember.roles.cache.filter((r) => !newMember.roles.cache.has(r.id));
		if (ajoutes.size === 0 && retires.size === 0) return;

		// Comparer les rôles un à un, pas leur nombre : un échange d'un rôle
		// contre un autre passait inaperçu.
		const auteur = await executeurRecent(newMember.guild, AuditLogEvent.MemberRoleUpdate, { cible: newMember.id });
		const par = auteur ? ` par <@${auteur.id}>` : '';

		if (ajoutes.size) {
			journal(newMember, config, `<@${newMember.id}> a reçu ${ajoutes.map((r) => `<@&${r.id}>`).join(', ')}${par}`, 'rolelog');
		}
		if (retires.size) {
			journal(newMember, config, `<@${newMember.id}> a perdu ${retires.map((r) => `<@&${r.id}>`).join(', ')}${par}`, 'rolelog');
		}

		if (!auteur || !ajoutes.size) return;
		if (!(await protections(newMember.guild.id)).antirole) return;

		// Le bot lui-même est protégé : sans ça, l'autorole ou le captcha
		// déclenchaient l'antirole contre le bot, puis sa propre sanction le
		// redéclenchait.
		if (await estProtege(newMember.guild, auteur.id, config)) return;

		await newMember.roles.remove(ajoutes, 'Antirole').catch(() => { });
		await sanctionner(newMember.guild, auteur.id, 'antirole', config,
			`a ajouté ${ajoutes.map((r) => `<@&${r.id}>`).join(', ')} à <@${newMember.id}>. Rôle retiré.`);
	},
};
