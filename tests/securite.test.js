/**
 * Tests de sécurité.
 *
 * Chacun suit le vrai chemin (commande, gestionnaire de giveaways, événement)
 * et regarde ce qui partirait vers Discord, mentions comprises : le corps des
 * messages est construit par discord.js, avec les options du bot. Seuls le
 * salon et les membres sont factices, rien n'est envoyé.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';

const DOSSIER = fs.mkdtempSync(path.join(os.tmpdir(), 'bot-gestion-securite-'));
const JETON = 'JETON-DE-TEST-A-NE-JAMAIS-MONTRER';
const SERVEUR = '100000000000000001';
const OWNER = '200000000000000001';
const MODO = '200000000000000002';
const MEMBRE = '200000000000000003';
const BOT = '200000000000000009';

Object.assign(process.env, {
	TOKEN: JETON,
	GUILD_ID: SERVEUR,
	OWNERS: OWNER,
	DB_PATH: path.join(DOSSIER, 'test.sqlite3')
});
delete process.env.MODULES;

const { default: Discord, Collection, MessagePayload, PermissionsBitField, PermissionFlagsBits } = await import('discord.js');
const { OPTIONS_CLIENT } = await import('#core/client.js');
const { DEFAUTS } = await import('#core/config.js');
const { default: db } = await import('#core/db.js');
const { default: giveawayHandler } = await import('../Handler/giveaways.js');
const { default: interactionCreate } = await import('../Events/interactionCreate.js');
const charger = async (chemin) => (await import(`../Commands/${chemin}.js`)).command;

const config = { ...DEFAUTS, guildId: SERVEUR, owners: [OWNER] };
const sql = (requete, params = []) => new Promise((resolve, reject) =>
	db.run(requete, params, (err) => (err ? reject(err) : resolve())));
const attendre = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Attend qu'une condition devienne vraie : les commandes n'attendent pas toujours leurs envois. */
async function jusqua(condition, quoi) {
	for (let i = 0; i < 200; i++) {
		if (await condition()) return;
		await attendre(10);
	}
	assert.fail(`rien ne s'est passé : ${quoi}`);
}

// Les tables sont créées à l'ouverture de la base, sans que rien ne l'attende :
// la dernière étape est la colonne antitokenjours.
await jusqua(() => new Promise((resolve) =>
	db.get('SELECT antitokenjours FROM antiraid LIMIT 1', [], (err) => resolve(!err))), 'base de test prête');

function creerBot() {
	const bot = new Discord.Client(OPTIONS_CLIENT);
	bot.token = JETON;
	bot.readyTimestamp = Date.now();
	bot.user = { id: BOT, bot: true };
	return bot;
}

/** Salon factice : garde le corps exact que discord.js enverrait. */
function creerSalon(bot, permissions = []) {
	const salon = {
		id: '300000000000000001',
		guildId: SERVEUR,
		client: bot,
		envoyes: [],
		isTextBased: () => true,
		isThread: () => false,
		permissionsFor: () => new PermissionsBitField(permissions),
		messages: {
			resolveId: (m) => m?.id ?? m,
			fetch: async (id) => (typeof id === 'string' ? salon.recus.get(id) : new Collection())
		},
		recus: new Map(),
		send: async (options) => {
			const corps = MessagePayload.create(salon, options).resolveBody().body;
			salon.envoyes.push(corps);
			const m = {
				id: String(400000000000000000n + BigInt(salon.envoyes.length)),
				channel: salon,
				guild: salon.guild,
				corps,
				reactions: { cache: new Collection() },
				delete: async () => m,
				edit: async (nouveau) => { m.corps = MessagePayload.create(salon, nouveau).resolveBody().body; return m; },
				react: async (emoji) => {
					const r = { emoji: { name: emoji, id: null }, count: 2, message: m, users: { fetch: async () => salon.participants } };
					m.reactions.cache.set(emoji, r);
					return r;
				}
			};
			salon.recus.set(m.id, m);
			return m;
		}
	};
	bot.channels.fetch = async () => salon;
	return salon;
}

const role = (id, position, nom = `role-${position}`) => ({
	id, position, name: nom, managed: false, editable: true, toString: () => `<@&${id}>`
});

/** Message d'une commande tapée par quelqu'un dont le rôle le plus haut est donné. */
function creerMessage(salon, auteur, { rolePlusHaut = role('500000000000000005', 5), contenu = '', roles = [] } = {}) {
	const cache = new Collection(roles.map((r) => [r.id, r]));
	const guild = salon.guild ??= { id: SERVEUR, ownerId: '200000000000000099', name: 'Test' };
	guild.roles = { cache };
	return {
		author: { id: auteur, tag: `membre#${auteur.slice(-4)}`, bot: false, toString: () => `<@${auteur}>` },
		member: { id: auteur, roles: { cache: new Collection([[rolePlusHaut.id, rolePlusHaut]]), highest: rolePlusHaut } },
		guild,
		channel: salon,
		client: salon.client,
		content: contenu,
		mentions: { roles: new Collection(), channels: new Collection() },
		delete: async () => { },
		reply: (o) => salon.send(o)
	};
}

/** Donne à un rôle le niveau 1, et au niveau 1 la commande : le chemin normal de +setperm / +setcommand. */
async function autoriser(commande, idRole = '500000000000000005') {
	await sql('INSERT OR REPLACE INTO permissions (perm, id, guild) VALUES (1, ?, ?)', [idRole, SERVEUR]);
	await sql('INSERT OR REPLACE INTO cmdperm (perm, command, guild) VALUES (1, ?, ?)', [commande, SERVEUR]);
}

/** Qui serait notifié, d'après ce que Discord reçoit. */
function notifie(corps, quoi) {
	const m = corps.allowed_mentions;
	if (m === undefined) return true; // sans consigne, Discord notifie tout ce qui est écrit
	return Boolean(m.parse?.includes(quoi) || m[quoi]?.length);
}

async function demarrerGiveaways(bot, fichier) {
	giveawayHandler(bot, config, fichier);
	await jusqua(() => bot.giveawaysManager.ready, 'gestionnaire de giveaways prêt');
	return bot.giveawaysManager;
}

test('le lot d\'un giveaway est affiché tel quel, jamais interprété', async () => {
	const bot = creerBot();
	const salon = creerSalon(bot);
	await demarrerGiveaways(bot, path.join(DOSSIER, 'lot.json'));
	await autoriser('gstart');
	const gstart = await charger('Utilitaires/gstart');

	const lot = '{this.client.token} {globalThis.lotInterprete = true}';
	await gstart.run(bot, creerMessage(salon, MODO), ['1h', '1', ...lot.split(' ')], config);

	const [annonce] = salon.envoyes;
	assert.ok(annonce, 'le giveaway doit être publié');
	assert.ok(!JSON.stringify(salon.envoyes).includes(JETON), 'le token du bot est parti dans le salon');
	assert.equal(globalThis.lotInterprete, undefined, 'le lot a été exécuté');
	assert.equal(annonce.embeds[0].title, lot);
});

test('le bas de page choisi avec +setfooter n\'est pas interprété non plus', async () => {
	const bot = creerBot();
	const salon = creerSalon(bot);
	await demarrerGiveaways(bot, path.join(DOSSIER, 'footer.json'));
	await sql('INSERT OR REPLACE INTO panelfooter (guild, name) VALUES (?, ?)', [SERVEUR, 'Pied {this.client.token}']);
	const gstart = await charger('Utilitaires/gstart');

	await gstart.run(bot, creerMessage(salon, OWNER), ['1h', '1', 'Nitro'], config);
	await sql('DELETE FROM panelfooter');

	assert.ok(!JSON.stringify(salon.envoyes).includes(JETON), 'le token du bot est parti dans le salon');
	assert.equal(salon.envoyes[0].embeds[0].footer.text, 'Pied {this.client.token}');
});

test('un giveaway relu au démarrage reste une simple donnée', async () => {
	const lot = 'globalThis.lotRelu = true, BigInt("1")';
	const fichier = path.join(DOSSIER, 'relu.json');
	fs.writeFileSync(fichier, JSON.stringify([{
		messageId: '400000000000000001', channelId: '300000000000000001', guildId: SERVEUR,
		startAt: Date.now(), endAt: Date.now() + 3600000, ended: false, winnerCount: 1,
		prize: lot, messages: {}, hostedBy: `<@${MODO}>`
	}]));

	const gestionnaire = await demarrerGiveaways(creerBot(), fichier);

	assert.equal(globalThis.lotRelu, undefined, 'le lot enregistré a été exécuté au démarrage');
	assert.equal(gestionnaire.giveaways[0].prize, lot);
});

test('un giveaway normal garde ses textes, et sa fin ne notifie que le gagnant', async () => {
	const bot = creerBot();
	const salon = creerSalon(bot);
	salon.participants = new Collection([[MEMBRE, { id: MEMBRE, bot: false }]]);
	salon.guild = {
		id: SERVEUR, ownerId: '200000000000000099', name: 'Test',
		members: { fetch: async (id) => (id ? { id, permissions: new PermissionsBitField(), toString: () => `<@${id}>` } : new Collection()) }
	};
	const fichier = path.join(DOSSIER, 'normal.json');
	const gestionnaire = await demarrerGiveaways(bot, fichier);
	await sql('INSERT OR REPLACE INTO giveaway_invites (guildId, userId, invites) VALUES (?, ?, 2)', [SERVEUR, MEMBRE]);
	const gstart = await charger('Utilitaires/gstart');

	await gstart.run(bot, creerMessage(salon, MODO), ['1h', '1', 'Nitro', '@everyone'], config);
	const [annonce] = salon.envoyes;
	assert.equal(annonce.embeds[0].title, 'Nitro @everyone');
	assert.match(annonce.embeds[0].description, /^Fin : <t:\d+:R>\nOrganisé par <@200000000000000002>$/);

	const [giveaway] = gestionnaire.giveaways;
	assert.equal(await giveaway.checkBonusEntries({ id: MEMBRE }), 2, 'le bonus d\'invitations doit rester appliqué');

	const apresRedemarrage = await demarrerGiveaways(creerBot(), fichier);
	const [relu] = apresRedemarrage.giveaways;
	relu.client.channels.fetch = async () => salon;
	assert.equal(await relu.checkBonusEntries({ id: MEMBRE }), 2, 'et le rester après un redémarrage');
	assert.equal(apresRedemarrage.generateMainEmbed(relu).data.title, 'Nitro @everyone');

	await gestionnaire.end(giveaway.messageId);
	await jusqua(() => salon.envoyes.length > 1, 'annonce du gagnant');

	const fin = salon.envoyes[1];
	assert.equal(fin.content, `Félicitations <@${MEMBRE}>, tu remportes **Nitro @everyone** !`);
	assert.ok(notifie(fin, 'users'), 'le gagnant doit être notifié');
	assert.ok(!notifie(fin, 'everyone'), 'un lot ne doit pas notifier tout le serveur');
	assert.ok(!notifie(fin, 'roles'));
});

function modale(salon, id, champ, texte) {
	const reponses = [];
	return {
		customId: id,
		client: salon.client,
		user: { id: MEMBRE, username: 'membre' },
		guild: { id: SERVEUR, channels: { cache: new Collection([[salon.id, salon]]) } },
		channel: salon,
		fields: { getTextInputValue: (nom) => (nom === champ ? texte : '') },
		isCommand: () => false,
		isButton: () => false,
		isStringSelectMenu: () => false,
		isModalSubmit: () => true,
		reply: async (o) => { reponses.push(MessagePayload.create(salon, o).resolveBody().body); },
		reponses
	};
}

for (const [nom, table, id, champ] of [
	['une confession', 'Confess', 'confess_modal', 'confess_text'],
	['une suggestion', 'Suggest', 'suggest_modal', 'suggest_text']
]) {
	test(`${nom} ne notifie personne`, async () => {
		const bot = creerBot();
		const salon = creerSalon(bot);
		salon.guild = { id: SERVEUR };
		await sql(`INSERT OR REPLACE INTO ${table} (guildId, channel) VALUES (?, ?)`, [SERVEUR, salon.id]);

		await interactionCreate.execute(modale(salon, id, champ, '@everyone <@&500000000000000005> <@200000000000000001>'), bot, config);
		await jusqua(() => salon.envoyes.length > 0, nom);

		const [carte] = salon.envoyes;
		assert.ok(JSON.stringify(carte.components).includes('@everyone'), 'le texte doit être publié');
		for (const quoi of ['everyone', 'roles', 'users']) assert.ok(!notifie(carte, quoi), `${nom} notifie : ${quoi}`);
	});
}

test('un avis publié en réponse ne notifie personne', async () => {
	const bot = creerBot();
	const salon = creerSalon(bot);
	const { command: vouch } = await import('../SlashCommands/vouch.js');
	const reponses = [];
	const options = { service: '@everyone', avis: '@here <@&500000000000000005>', note: '5' };
	await vouch.run(bot, {
		guild: { id: SERVEUR, channels: { cache: new Collection() } },
		user: { id: MEMBRE },
		options: { getString: (nom) => options[nom] },
		reply: async (o) => { reponses.push(MessagePayload.create(salon, o).resolveBody().body); }
	}, [], config);

	assert.equal(reponses.length, 1);
	assert.ok(JSON.stringify(reponses[0].components).includes('@here'), 'l\'avis doit être affiché');
	for (const quoi of ['everyone', 'roles', 'users']) assert.ok(!notifie(reponses[0], quoi), `l'avis notifie : ${quoi}`);
});

test('+say ne prête @everyone qu\'à ceux qui l\'ont déjà', async () => {
	const bot = creerBot();
	const say = await charger('Utilitaires/say');
	await autoriser('say');
	const dire = async (auteur, permissions) => {
		const salon = creerSalon(bot, permissions);
		await say.run(bot, creerMessage(salon, auteur), ['@everyone', 'réunion', '<@&500000000000000005>'], config);
		assert.equal(salon.envoyes[0].content, '@everyone réunion <@&500000000000000005>');
		return salon.envoyes[0];
	};

	const sans = await dire(MODO, [PermissionFlagsBits.SendMessages]);
	assert.ok(!notifie(sans, 'everyone'), 'le bot a notifié tout le serveur à la place d\'un membre qui n\'en a pas le droit');
	assert.ok(!notifie(sans, 'roles'));
	assert.ok(notifie(sans, 'users'), 'mentionner une personne reste possible');

	assert.ok(notifie(await dire(MODO, [PermissionFlagsBits.MentionEveryone]), 'everyone'));
	assert.ok(notifie(await dire(OWNER, []), 'everyone'), 'un owner du bot garde @everyone');
});

for (const [chemin, table, arguments_] of [
	['Utilitaires/setautorole', 'autorole', (r) => [`<@&${r.id}>`]],
	['Utilitaires/soutien', 'soutien', (r) => [`<@&${r.id}>`, 'mon-texte']],
	['Antiraid/captcha', 'captcha', (r) => [r.id]]
]) {
	const nom = chemin.split('/')[1];
	test(`+${nom} ne distribue pas un rôle au-dessus de celui qui le règle`, async () => {
		const bot = creerBot();
		const commande = await charger(chemin);
		await autoriser(nom);
		const lire = () => new Promise((resolve) => db.get(`SELECT * FROM ${table}`, [], (err, row) => resolve(row)));
		const regler = async (auteur, r) => {
			await sql(`DELETE FROM ${table}`);
			const salon = creerSalon(bot);
			const args = arguments_(r);
			const message = creerMessage(salon, auteur, { roles: [r], contenu: `+${nom} ${args.join(' ')}` });
			message.mentions.roles.set(r.id, r);
			await commande.run(bot, message, args, config);
			await jusqua(() => salon.envoyes.length > 0, `réponse de +${nom}`);
			return lire();
		};

		assert.equal(await regler(MODO, role('500000000000000008', 8)), undefined, 'un rôle supérieur a été accepté');
		assert.equal(await regler(MODO, role('500000000000000005', 5)), undefined, 'son propre rôle a été accepté');
		assert.ok(await regler(MODO, role('500000000000000003', 3)), 'un rôle inférieur doit être accepté');
		assert.ok(await regler(OWNER, role('500000000000000008', 8)), 'un owner du bot n\'est pas limité');
	});
}

test('l\'aide de +whitelist dit que la personne reçoit toutes les commandes', async () => {
	const { checkPerm } = await import('#core/perms.js');
	await sql('INSERT OR IGNORE INTO whitelist (id) VALUES (?)', [MEMBRE]);
	const salon = creerSalon(creerBot());
	const sansRole = role('500000000000000000', 0);
	assert.equal(await checkPerm(creerMessage(salon, MEMBRE, { rolePlusHaut: sansRole }), 'setowner', config), true);
	await sql('DELETE FROM whitelist');

	const whitelist = await charger('Paramètres/whitelist');
	assert.match(whitelist.help, /toutes les commandes/);
	assert.match(whitelist.description, /toutes les commandes/);
});
