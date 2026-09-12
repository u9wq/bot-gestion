/**
 * Test de fumée du chargement des commandes.
 *
 * Il vaut à lui seul plusieurs tests unitaires : il attrape toute régression
 * du loader, du filtre de modules, et tout import cassé dans les 109 fichiers
 * de commandes — les trois choses qui rendent une instance client inutilisable.
 *
 * Chaque cas tourne dans un sous-processus : le registre de modules ESM est mis
 * en cache par processus, donc deux valeurs de MODULES dans le même processus
 * donneraient le même résultat.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';

const ICI = path.dirname(fileURLToPath(import.meta.url));
const CHARGEUR = path.join(ICI, '_charger.mjs');

// Base jetable : les tests ne doivent jamais toucher la base d'une instance.
const BASE_TEST = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'bot-gestion-')), 'test.sqlite3');

function charger(modules) {
	const env = {
		...process.env,
		TOKEN: 'jeton-de-test',
		GUILD_ID: '000000000000000000',
		OWNERS: '000000000000000001',
		DB_PATH: BASE_TEST
	};
	if (modules === undefined) delete env.MODULES;
	else env.MODULES = modules;

	const sortie = execFileSync(process.execPath, [CHARGEUR], { env, encoding: 'utf8' });
	return JSON.parse(sortie);
}

test('sans MODULES, toutes les commandes sont chargées', () => {
	const r = charger(undefined);
	assert.equal(r.nbCommandes, 109, 'le catalogue complet doit rester à 109 commandes');
	assert.equal(r.slash.length, 1);
	assert.ok(r.modules.includes('core'));
});

test('aucune collision de nom ni d\'alias', () => {
	// Une collision fait qu'une commande en écrase silencieusement une autre :
	// bot.commands.set() n'avertit pas, le client perd une fonction sans trace.
	const r = charger(undefined);
	assert.deepEqual(r.collisions, []);
});

test('tous les événements se chargent', () => {
	// Un fichier d'Events qui ne s'importe pas est silencieusement ignoré par le
	// handler : sans ce test, une instance client tournerait sans modération des
	// arrivées ou sans logs, et personne ne s'en apercevrait avant le client.
	const r = charger(undefined);
	const attendus = [
		'clientReady', 'messageCreate', 'interactionCreate', 'guildCreate',
		'guildMemberAdd', 'guildMemberRemove', 'guildBanAdd', 'channelCreate',
		'voiceStateUpdate', 'webhooksUpdate'
	];
	for (const nom of attendus) {
		assert.ok(r.evenements.includes(nom), 'événement non attaché : ' + nom);
	}
	assert.ok(
		r.journal.some((l) => l.includes('[EVENT] 17 événements chargés')),
		'le nombre d evenements charges a change : ' + r.journal.filter((l) => l.includes('[EVENT]')).join(' | ')
	);
});

test('chaque commande chargée porte une catégorie', () => {
	// +help groupe par catégorie : une commande sans catégorie serait invisible.
	const r = charger(undefined);
	assert.equal(r.categories['SANS-CATEGORIE'], undefined);
});

test('un module non livré ne charge aucune de ses commandes', () => {
	const r = charger('core,moderation,logs');
	assert.deepEqual(r.modules, ['core', 'moderation', 'logs']);
	assert.equal(r.nbCommandes, 58, 'Informations 16 + Paramètres 15 + Modérations 18 + Logs 9');

	for (const absente of ['ticket', 'antilink', 'gstart', 'snake', 'say']) {
		assert.ok(!r.noms.includes(absente), `${absente} ne devrait pas être chargée`);
	}
	for (const presente of ['ban', 'clear', 'modlog', 'help', 'config']) {
		assert.ok(r.noms.includes(presente), `${presente} devrait être chargée`);
	}
});

test('core est forcé même s\'il n\'est pas demandé', () => {
	// Sans core, +help et +config disparaissent : le bot devient inadministrable.
	const r = charger('moderation');
	assert.ok(r.modules.includes('core'));
	assert.ok(r.noms.includes('help'));
});

test('giveaways est séparable des utilitaires', () => {
	// gstart/gend/greroll dépendent de bot.giveawaysManager, que index.js ne
	// branche que si le module est actif : les livrer sans lui ferait planter.
	const sans = charger('core,utilitaires');
	assert.ok(!sans.noms.includes('gstart'));
	assert.ok(sans.noms.includes('say'), 'le reste des utilitaires doit rester');

	const avec = charger('core,utilitaires,giveaways');
	assert.ok(avec.noms.includes('gstart'));
	assert.equal(avec.nbCommandes - sans.nbCommandes, 5);
});

test('tickets.paypal est un sous-module de tickets', () => {
	const sans = charger('core,tickets');
	assert.ok(sans.noms.includes('ticket'));
	assert.ok(!sans.noms.includes('ppl'));

	const avec = charger('core,tickets,tickets.paypal');
	assert.ok(avec.noms.includes('ppl'));
	assert.ok(avec.noms.includes('pplconfig'));
});

test('un sous-module entraîne son parent', () => {
	const r = charger('core,tickets.paypal');
	assert.ok(r.modules.includes('tickets'), 'tickets.paypal sans tickets n\'a pas de sens');
	assert.ok(r.noms.includes('ticket'));
});

test('une clé de module inconnue est ignorée sans casser le démarrage', () => {
	const r = charger('core,nawak,moderation');
	assert.deepEqual(r.modules, ['core', 'moderation']);
	assert.ok(r.noms.includes('ban'));
});

test('la commande slash suit son module', () => {
	assert.deepEqual(charger('core,utilitaires').slash, ['vouch']);
	assert.deepEqual(charger('core,moderation').slash, []);
});

test('l\'ordre d\'affichage de +help est stable', () => {
	const r = charger(undefined);
	assert.deepEqual(r.ordreHelp, [
		'Utilitaires', 'Modérations', 'Gestions', 'Antiraid',
		'Logs', 'Contact', 'Jeux', 'Paramètres', 'Informations'
	]);
});
