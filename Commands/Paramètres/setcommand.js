import db from '#core/db.js';
import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';

/**
 * Lecture commune à setcommand et delcommand.
 * Niveaux : « 1 », « 1,2 » ou « public ». Commandes : séparées par des
 * virgules ou des espaces, alias acceptés et ramenés au nom canonique.
 */
export function lireNiveauxEtCommandes(bot, args) {
	const niveaux = [...new Set((args[0] || '').split(',').map((n) => {
		const brut = n.trim().toLowerCase();
		if (brut === 'public') return 'public';
		const nombre = parseInt(brut, 10);
		return Number.isInteger(nombre) && nombre >= 1 && nombre <= 12 ? nombre : null;
	}).filter((n) => n !== null))];

	const noms = args.slice(1).join(' ').split(/[\s,]+/).map((c) => c.trim().toLowerCase()).filter(Boolean);
	const inconnues = noms.filter((nom) => !bot.commands.has(nom));
	const commandes = [...new Set(noms.filter((nom) => bot.commands.has(nom)).map((nom) => bot.commands.get(nom).name))];

	return { niveaux, commandes, inconnues };
}

export const command = {
	name: 'setcommand',
	helpname: 'setcommand <niveau> <commandes>',
	aliases: ['setcmd', 'setcommande'],
	description: 'Rattache des commandes à un niveau de permission',
	help: "setcommand <niveau> <commandes>\nExemple : setcommand 1 ban,kick,mute\nPlusieurs niveaux : setcommand 1,2 warn\n`public` ouvre la commande à tout le serveur quand +setpublic est actif.",
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const { niveaux, commandes, inconnues } = lireNiveauxEtCommandes(bot, args);

		if (niveaux.length === 0 || (commandes.length === 0 && inconnues.length === 0)) {
			return send(message.channel, notice(`Usage : \`${config.prefix}setcommand <niveau> <commandes>\`\nExemple : \`${config.prefix}setcommand 1 ban,kick,mute\``, config.color));
		}

		// Le message d'erreur restait cinq secondes avant de s'effacer : trop peu
		// pour relire la liste et corriger la faute de frappe.
		if (inconnues.length) {
			return send(message.channel, notice(`Commande${inconnues.length > 1 ? 's' : ''} inconnue${inconnues.length > 1 ? 's' : ''} : ${inconnues.map((c) => `\`${c}\``).join(', ')}. Rien n'a été modifié.`, config.color));
		}

		await Promise.all(niveaux.flatMap((niveau) => commandes.map((nom) => new Promise((resolve) => {
			db.run('INSERT OR IGNORE INTO cmdperm (perm, command, guild) VALUES (?, ?, ?)', [niveau, nom, message.guild.id], resolve);
		}))));

		return send(message.channel, notice(
			`${commandes.map((c) => `\`${c}\``).join(', ')} rattachée${commandes.length > 1 ? 's' : ''} au niveau ${niveaux.join(', ')}.`,
			config.color
		));
	},
};
