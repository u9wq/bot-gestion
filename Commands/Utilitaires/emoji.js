import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';

export const command = {
	name: 'emoji',
	helpname: 'emoji <emoji> [emoji...]',
	description: "Ajoute au serveur des emojis venus d'un autre serveur",
	help: "emoji <emoji> [emoji...]\nColle un ou plusieurs emojis personnalisés : ils sont copiés sur ce serveur sous le même nom.",
	run: async (bot, message, args, config) => {
		if (await denyIfNoPerm(message, command.name, config)) return;

		const trouves = [...message.content.matchAll(/<(a)?:(\w{2,32}):(\d{17,20})>/g)];

		// Sans argument, l'ancienne version plantait ; avec un emoji standard,
		// elle ne répondait rien.
		if (trouves.length === 0) {
			return send(message.channel, notice(`Usage : \`${config.prefix}emoji <emoji personnalisé>\`\n-# Les emojis standards (😀) ne peuvent pas être ajoutés, ils existent déjà partout.`, config.color));
		}

		const ajoutes = [];
		const echecs = [];

		for (const [, anime, nom, id] of trouves.slice(0, 10)) {
			const emoji = await message.guild.emojis.create({
				name: nom,
				attachment: `https://cdn.discordapp.com/emojis/${id}.${anime ? 'gif' : 'png'}`
			}).catch((error) => {
				echecs.push(`\`${nom}\` : ${error.message}`);
				return null;
			});
			if (emoji) ajoutes.push(emoji.toString());
		}

		return send(message.channel, notice(
			[ajoutes.length ? `Ajouté${ajoutes.length > 1 ? 's' : ''} : ${ajoutes.join(' ')}` : null, ...echecs].filter(Boolean).join('\n'),
			config.color
		));
	},
};
