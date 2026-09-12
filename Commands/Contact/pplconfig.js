import { EmbedBuilder } from 'discord.js';
import db from '#core/db.js';
import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';

export const command = {
	name: 'pplconfig',
	helpname: 'pplconfig <@user> <lien>',
	description: 'Configure le lien PayPal d\'un utilisateur',
	help: 'pplconfig <@user> <lien> | pplconfig <@user> remove',
	run: async (bot, message, args, config) => {

		if (await denyIfNoPerm(message, command.name, config)) return;

		const user = message.mentions.users.first();
		const link = args[1];

		if (!user || !link) {
			return send(message.channel, notice(`Utilisation : \`${config.prefix}pplconfig @user <lien>\` ou \`${config.prefix}pplconfig @user remove\``, config.color));
		}

		if (link === 'remove') {
			db.run('DELETE FROM paypallinks WHERE userId = ?', [user.id], function (err) {
				if (err) return send(message.channel, notice('Erreur SQL.', config.color));
				if (this.changes === 0) return send(message.channel, notice(`Aucun lien PayPal configuré pour ${user.tag}.`, config.color));
				const embed = new EmbedBuilder()
					.setDescription(`Lien PayPal de **${user.tag}** supprimé.`)
					.setColor(config.color);
				message.reply({ embeds: [embed] });
			});
			return;
		}

		db.run('INSERT OR REPLACE INTO paypallinks (userId, paypal) VALUES (?, ?)', [user.id, link], (err) => {
			if (err) return send(message.channel, notice('Erreur SQL.', config.color));
			const embed = new EmbedBuilder()
				.setDescription(`Lien PayPal de **${user.tag}** configuré.`)
				.setColor(config.color);
			message.reply({ embeds: [embed] });
		});
	},
};