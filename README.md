# Bot de gestion Discord

Bot de gestion pour un serveur Discord communautaire, écrit en Node.js avec
discord.js v14. Il couvre la modération, la protection contre les raids, un
système de tickets, la journalisation des événements du serveur et plusieurs
fonctions d'animation.

Le projet compte **109 commandes** réparties en 9 catégories, **17 écouteurs
d'événements** et une base SQLite de 34 tables. L'ensemble est configurable
depuis Discord : à l'exception du token, aucun réglage ne demande d'éditer un
fichier.

> Ce dépôt est un projet personnel réalisé pour apprendre la conception d'une
> application Node.js structurée : chargement dynamique de modules, accès
> concurrent à une base de données, intégration d'une API tierce et gestion des
> droits d'accès.

## Fonctionnalités

- **Modération** — bannissement, expulsion, derank, mute textuel et vocal,
  verrouillage et recréation de salons, nettoyage de messages. Les avertissements
  sont conservés en base et consultables membre par membre.
- **Protection anti-raid** — 10 modules indépendants (liens, spam, bots, webhooks,
  everyone, bannissements, salons, rôles, mises à jour du serveur, vanity URL),
  chacun avec sa propre sanction : ban, kick, derank ou timeout. Captcha à bouton
  pour filtrer les arrivées.
- **Tickets** — menu à catégories et sous-catégories, rôles mentionnés
  automatiquement à l'ouverture, gestion des participants, conditions de service,
  liens PayPal par vendeur.
- **Journalisation** — 8 flux indépendants (modération, messages, raids, rôles,
  tickets, vocaux, boosts, configuration), chacun dirigé vers le salon de votre
  choix. `+configlog <id catégorie>` les installe tous d'un coup, visibles des
  seuls owners.
- **Animation** — giveaways avec classement des invitations, confessions anonymes,
  suggestions votées, avis clients, salons vocaux temporaires, salons de
  statistiques, message de bienvenue à variables, rôle automatique.
- **Permissions** — 12 niveaux attribuables aux rôles, avec attachement des
  commandes niveau par niveau, whitelist et liste d'owners.

## Technologies et choix

| Technologie | Rôle | Pourquoi celle-ci |
| --- | --- | --- |
| Node.js 18+ | Environnement d'exécution | Modèle événementiel non bloquant, adapté à un bot qui attend en permanence des événements réseau |
| discord.js v14 | Client de l'API Discord | Bibliothèque de référence, typée, qui masque la gestion de la passerelle WebSocket et des limites de débit |
| ESM (`import`/`export`) | Système de modules | Standard du langage, et surtout `import()` dynamique — indispensable pour charger les commandes sans les lister à la main |
| SQLite via `sqlite3` | Persistance | Aucun serveur à installer, la base est un fichier. Suffisant pour un seul serveur Discord, et déployable partout |
| `dotenv` | Chargement des secrets | Sépare le token du code, condition pour publier le dépôt |
| `discord-giveaways` | Tirages au sort | Gère la persistance et les minuteries des giveaways, un problème déjà résolu qu'il n'était pas utile de réécrire |

### Pourquoi SQLite plutôt qu'un fichier JSON

La première intuition, pour un bot, est de tout stocker dans un JSON. Deux
raisons y font renoncer :

- **Les écritures concurrentes.** Plusieurs événements peuvent modifier l'état au
  même instant — un membre rejoint pendant qu'un modérateur sanctionne. Réécrire
  un fichier entier à chaque fois expose à des pertes de données.
- **Les recherches.** Retrouver les sanctions d'un membre parmi des milliers
  d'entrées est une requête `WHERE` en SQL, contre un parcours complet en JSON.

SQLite apporte les transactions et l'indexation sans imposer d'installer un
serveur de base de données.

## Architecture

```
index.js               point d'entrée unique
command.template.js    gabarit de commande, jamais chargé par le bot
Commands/              109 commandes à préfixe, un dossier par catégorie
SlashCommands/         commandes slash
Events/                17 écouteurs d'événements Discord
Handler/               chargeurs et branchements
Utils/                 code partagé : configuration, permissions, panneaux, audit
Games/                 logique du jeu snake
```

### Le flux de démarrage

`index.js` est le seul fichier à exécuter. Son déroulement est volontairement
séquentiel :

1. **Construction du client** avec les intents et les partials nécessaires, puis
   création des collections qui accueilleront les commandes.
2. **Branchement des gestionnaires transverses** — capture des erreurs non
   interceptées, gestionnaire de giveaways.
3. **Chargement des modules** — commandes, commandes slash, événements.
4. **Connexion à Discord.**

L'ordre n'est pas anodin. Dans une première version, `login()` était appelé avant
le chargement, et les promesses des chargeurs n'étaient pas attendues : les
premiers événements pouvaient arriver avant que leurs écouteurs existent. Le
correctif tient en un `await` bien placé, mais le bug était invisible en
développement et ne se serait manifesté qu'en production, sous charge.

`command.template.js` n'est **pas** un second point d'entrée : c'est un gabarit à
copier pour créer une commande. Il s'appelait `base.js`, un nom qui laissait croire
à un fichier de démarrage alternatif.

### Le chargement automatique des commandes

Aucun fichier ne liste les commandes. `Handler/loader.js` parcourt récursivement
les dossiers et importe chaque module :

```js
export function importer(fichier) {
	return import(pathToFileURL(path.resolve(fichier)).href);
}
```

Le passage par `pathToFileURL` n'est pas décoratif : sous Windows, `import()` d'un
chemin absolu de la forme `D:\...` échoue, car la spécification ESM attend une URL.
C'est le genre de détail qui ne se voit qu'au moment d'exécuter le projet sur un
autre système.

Ajouter une commande consiste donc à déposer un fichier dans le bon dossier. Le
chargeur valide que chaque module expose bien `name` et `run`, et signale ceux qui
ne s'importent pas sans interrompre le démarrage : une commande cassée ne doit pas
empêcher les 108 autres de fonctionner.

### Le système de permissions

Le besoin : permettre à un propriétaire de déléguer certaines commandes à des
rôles précis, sans dépendre des permissions natives de Discord, trop grossières.

La solution repose sur deux tables et une cascade à cinq niveaux, décrite en tête
de [Utils/perms.js](Utils/perms.js). L'essentiel tient dans le croisement de
`permissions` (un rôle porte un niveau de 1 à 12) et `cmdperm` (une commande est
rattachée à un niveau). Un membre peut lancer une commande si l'un de ses rôles
porte un niveau auquel elle est rattachée.

### L'affichage

Les panneaux interactifs utilisent les **Components V2** de Discord plutôt que les
embeds classiques. La différence est structurelle : dans un embed, les boutons
occupent une ligne séparée sous le cadre ; dans un conteneur, ils sont des enfants
du cadre, au même niveau que le texte et les séparateurs.

[Utils/ui.js](Utils/ui.js) centralise cette construction derrière une fonction
`panel()`, pour que les commandes décrivent ce qu'elles veulent afficher sans
manipuler les builders de discord.js.

### Handler

| Fichier | Rôle |
| --- | --- |
| `loader.js` | Parcours récursif des dossiers et import compatible Windows |
| `Commands.js` | Charge `Commands/`, enregistre noms et alias |
| `slashCommands.js` | Charge `SlashCommands/` et prépare l'enregistrement Discord |
| `Events.js` | Branche les écouteurs et capture leurs erreurs |
| `giveaways.js` | Gestionnaire de tirages et récapitulatif de fin |
| `anticrash.js` | Journalise les erreurs non capturées, arrêt propre sur SIGINT |

## Difficultés rencontrées

Les problèmes ci-dessous sont réels et documentés parce qu'ils ont chacun demandé
une méthode différente pour être trouvés.

### 89 copies de la même fonction

Chaque commande embarquait sa propre copie du contrôle de permission : environ
65 lignes identiques, dupliquées dans presque tous les fichiers. Toute correction
de la logique d'accès aurait dû être répétée 89 fois.

Remplacer aveuglément était risqué : rien ne garantissait que les copies fussent
identiques. La démarche a donc été d'abord de **mesurer** — extraire le bloc de
chaque fichier, normaliser le nom de la fonction, et comparer les empreintes.
Résultat : 84 fichiers strictement identiques et 4 variantes ne différant que par
le formatage et les noms de variables. La migration était donc sûre.

Un cas particulier a été traité à part : `help.js` appelle la fonction une seconde
fois, pour n'afficher à chaque membre que les commandes auxquelles il a accès. Il
importe donc la fonction partagée au lieu de la garde.

**Résultat : le commit de nettoyage retire 7 963 lignes** pour 2 912 ajoutées,
dont l'essentiel provient de cette déduplication. Aucun changement de
comportement : les 109 commandes ont été rechargées et validées après migration.

### Une fonctionnalité qui n'avait jamais fonctionné

Un module `antitoken` devait expulser les comptes Discord trop récents. Le code
existait, était référencé à trois endroits, et s'affichait dans le tableau de bord
du bot. Il n'avait pourtant jamais tourné : il interrogeait une colonne
`antiraid.antitoken` qui n'avait jamais été créée. La requête échouait à chaque
arrivée d'un membre, et le gestionnaire d'erreur sortait silencieusement.

La cause profonde est instructive : `CREATE TABLE IF NOT EXISTS` **n'ajoute pas**
une colonne à une table déjà créée. Ajouter un champ à un schéma existant demande
une migration explicite :

```js
db.run('ALTER TABLE antiraid ADD COLUMN antitoken INTEGER DEFAULT 0', (err) => {
	if (err && !err.message.includes('duplicate column')) console.error(err);
});
```

L'erreur `duplicate column` est attendue dès le deuxième démarrage : il faut
l'absorber sans masquer les autres.

### Un ordre d'appel qui inverse le résultat

En ajoutant un message privé prévenant le membre sanctionné, une contrainte non
évidente apparaît : une fois la personne bannie, elle n'a plus de serveur en commun
avec le bot, qui ne peut donc plus lui écrire. Le message doit partir **avant** la
sanction, pas après. Écrit dans l'ordre naturel, le code se serait exécuté sans
erreur et n'aurait jamais rien envoyé.

### Un fichier absent du dépôt sans que rien ne l'indique

Après avoir réécrit le `.gitignore`, un fichier nouvellement créé n'entrait pas
dans les commits. La cause : le motif `logs/`, destiné aux fichiers de
journalisation, correspondait aussi au dossier `Commands/Logs/` — git étant
insensible à la casse sous Windows.

Le piège tient à ce qu'un `.gitignore` **n'a aucun effet sur les fichiers déjà
suivis** : les huit anciennes commandes du dossier continuaient d'apparaître
normalement, et seule la nouvelle disparaissait. Un clone frais aurait donné un bot
incomplet. Le correctif consiste à ancrer le motif à la racine : `/logs/`.

La leçon retenue : `git status` ne suffit pas, il faut vérifier avec
`git status --untracked-files=all` et `git check-ignore -v`.

### Migrer un affichage sans casser l'existant

Le passage des embeds aux Components V2 a révélé une dépendance cachée. Le code
retirait le bouton du panneau précédent avec `message.edit({ components: [] })`.
Inoffensif sur un embed, où le contenu vit ailleurs — destructeur en V2, où le
texte **est** un composant : la ligne aurait vidé le message entier.

Le remplacement consiste à supprimer l'ancien panneau et à en publier un nouveau,
plutôt qu'à le modifier.

## Compétences démontrées

### JavaScript et programmation asynchrone

- **Modules ESM et import dynamique** — chargement des commandes à l'exécution,
  sans registre manuel, avec résolution d'URL compatible Windows et Linux.
- **Encapsulation de callbacks en promesses.** Le pilote `sqlite3` fonctionne par
  callbacks. Chaque requête est enveloppée dans une `Promise` pour permettre
  l'usage de `async`/`await` et la propagation normale des erreurs.
- **Maîtrise des rejets non capturés.** Un `.catch()` manquant sur une promesse
  fait tomber le processus. Les points d'échec prévisibles — messages privés
  fermés, salon supprimé en cours de partie, permissions manquantes — sont traités
  explicitement.
- **Fonctions d'ordre supérieur et fermetures**, notamment dans la boucle de jeu
  du snake, où l'état de la partie vit dans la portée du callback d'envoi.

### API Discord

- Intents et partials, et compréhension de ce que chacun débloque.
- Écoute de 17 événements de la passerelle.
- Interactions : boutons, menus déroulants, fenêtres modales, commandes slash.
- Components V2, et leurs contraintes propres.
- Permissions de salon, hiérarchie des rôles, limites de l'API.

### Structuration de code

- Séparation nette entre point d'entrée, chargeurs, commandes, événements et
  utilitaires.
- Convention unique pour 109 commandes, validée au démarrage.
- Refactorisation à grande échelle menée par la mesure : empreinte des blocs
  dupliqués, migration automatisée, vérification par rechargement complet.
- Suppression de code mort identifié méthodiquement — 171 imports inutilisés
  détectés par analyse statique, et non à l'œil.

### Base de données

- Conception d'un schéma relationnel de 34 tables.
- Requêtes paramétrées systématiques, qui écartent l'injection SQL.
- Migrations de schéma idempotentes, rejouables à chaque démarrage.

### Sécurité et bonnes pratiques

- Secrets hors du dépôt, historique git vérifié.
- Contrôle d'accès à cinq niveaux, appliqué à toutes les commandes sans exception.
- Journal d'audit des commandes sensibles, **tentatives refusées comprises** — la
  trace d'un accès refusé est souvent plus utile que celle d'un accès autorisé.
- Démarrage qui refuse de continuer avec un message explicite plutôt que de
  planter, lorsqu'une valeur obligatoire manque.

### Outillage

- Git : branches, commits atomiques, lecture d'un diff de 8 000 lignes.
- Diagnostic de comportements spécifiques à une plateforme — chemins Windows,
  sensibilité à la casse, fins de ligne.
- Documentation destinée à quelqu'un qui découvre le projet.

## Prérequis

| Dépendance | Version |
| --- | --- |
| Node.js | 18 ou plus récent |
| npm | fourni avec Node.js |
| Outils de compilation | requis par `sqlite3` (build-essential sous Linux, Visual Studio Build Tools sous Windows) |

Côté Discord, l'application doit avoir les **trois intents privilégiés activés**
dans le portail développeur : Presence, Server Members et Message Content. Sans
Message Content, aucune commande à préfixe ne fonctionne.

## Installation

```bash
git clone <url-du-depot>
cd bot-gestion
npm install
```

Copiez ensuite le fichier d'exemple et renseignez-le :

```bash
cp .env.example .env
```

`config.json` n'est pas à créer à la main : il est généré au premier démarrage à
partir des variables ci-dessous. `config.example.json` sert uniquement de référence
pour connaître toutes les clés disponibles.

## Configuration

### Variables d'environnement — `.env`

| Variable | Obligatoire | Rôle |
| --- | --- | --- |
| `TOKEN` | oui | Token du bot, depuis le portail développeur Discord |
| `GUILD_ID` | oui | Identifiant du serveur autorisé. Sans lui le bot quitterait votre serveur au démarrage |
| `OWNERS` | oui | Identifiants des propriétaires, séparés par des virgules |
| `PREFIX` | non | Préfixe des commandes, `+` par défaut |
| `COLOR` | non | Couleur des panneaux, `#ED4245` par défaut |

Sur un panneau d'hébergement type Pterodactyl, ces variables se renseignent dans
l'interface : aucun fichier à écrire à la main.

`GUILD_ID`, `OWNERS`, `PREFIX` et `COLOR` ne servent qu'au **premier démarrage**,
où elles créent `config.json`. Ensuite ce fichier fait foi, et tout se règle depuis
Discord avec `+config`, `+prefix`, `+setcolor` et `+setfooter`. Seul `TOKEN` reste
lu à chaque lancement.

Si une valeur obligatoire manque, le bot s'arrête au démarrage avec un message
expliquant précisément quoi renseigner et où.

### Configuration du serveur — `config.json`

| Clé | Rôle |
| --- | --- |
| `prefix` | Préfixe des commandes |
| `color` | Couleur par défaut des panneaux, au format `#RRGGBB` |
| `owners` | Tableau d'identifiants ayant accès à tout, non modifiable par commande |
| `guildId` | Identifiant de l'unique serveur autorisé |
| `titre`, `description`, `tfooter`, `ticketBanner` | Panneau de tickets |
| `vouchBanner` | Bannière des avis |
| `ctitre`, `cdescription`, `ccolor`, `cimage`, `cemoji` | Panneau de captcha |
| `ticketColor`, `vouchColor`, `confessColor`, `suggestColor` | Couleur par famille de panneau, repli sur `color` |

Hormis `owners` et `guildId`, toutes ces clés se modifient en jeu avec `+config`,
`+prefix`, `+setcolor` et `+setfooter`.

## Lancement

```bash
npm start
```

La base SQLite `database.sqlite3` est créée automatiquement au premier démarrage,
avec l'ensemble de ses tables.

## Déploiement sur un panneau d'hébergement

Ces instructions valent pour Pterodactyl et les panneaux qui en dérivent.

### L'egg et la version de Node

Utilisez un egg **Node.js générique**. Réglez la version sur **18 minimum**, 20 ou
22 de préférence, et indiquez `index.js` comme fichier principal. La commande de
démarrage peut être `node index.js` ou `npm start` : les chemins du bot sont
résolus depuis l'emplacement du code, jamais depuis le dossier de lancement.

### Envoyer les fichiers

Par SFTP ou par le gestionnaire de fichiers du panneau. **N'envoyez pas
`node_modules`** — le panneau lance `npm install` au démarrage et reconstruira les
dépendances pour son propre système.

### La configuration — deux méthodes

**Par les variables du panneau.** Renseignez `TOKEN`, `GUILD_ID` et `OWNERS` dans
l'onglet Démarrage. Au premier lancement, le bot crée `config.json` à partir de ces
valeurs.

**Par un fichier `.env`.** Envoyez un fichier `.env` à la racine, sur le modèle de
`.env.example`. Cette méthode fonctionne toujours.

> Pterodactyl n'affiche que les variables **déclarées dans l'egg**. Si le vôtre ne
> prévoit pas `GUILD_ID` ni `OWNERS`, vous ne pourrez pas les ajouter depuis
> l'interface : passez par `.env`, ou modifiez l'egg pour y déclarer ces variables.

### Ce que le bot écrit sur le disque

| Fichier | Contenu | À conserver lors d'une mise à jour |
| --- | --- | --- |
| `config.json` | Réglages du serveur | oui |
| `database.sqlite3` | Sanctions, tickets, permissions, logs | oui, impérativement |
| `giveaways.json` | Tirages en cours | oui |

Lors d'une mise à jour, remplacez uniquement les fichiers de code. Écraser
`database.sqlite3` efface l'historique des sanctions et toute la configuration des
permissions.

### Problèmes courants

| Symptôme | Cause probable | Solution |
| --- | --- | --- |
| Le bot s'arrête avec un message en rouge | Une valeur obligatoire manque | Le message indique laquelle et où la renseigner |
| `Used disallowed intents` | Intents privilégiés désactivés | Activez Presence, Server Members et Message Content dans le portail développeur |
| Le bot démarre mais aucune commande ne répond | Message Content désactivé, ou aucun owner défini | Vérifiez l'intent, puis `OWNERS` |
| Le bot quitte le serveur juste après l'invitation | `GUILD_ID` ne correspond pas | Le bot est mono-serveur et quitte tous les autres |
| `npm install` échoue sur `sqlite3` | Image Alpine (musl) ou ARM, sans binaire précompilé | Utilisez une image Debian x64, la plus courante sur les panneaux |

Sur une image Debian x64 standard, `sqlite3` télécharge un binaire déjà compilé et
ne nécessite aucun outil de compilation.

## Convention de commande

Chaque fichier de `Commands/` et `SlashCommands/` exporte un objet nommé
`command`. Le chargeur ignore tout fichier qui n'expose pas au minimum `name` et
`run`, et le signale au démarrage sans interrompre le reste.

```js
export const command = {
	name: 'exemple',                          // nom d'appel, unique
	helpname: 'exemple <argument> [option]',  // syntaxe affichée dans +help
	aliases: [],                              // facultatif
	description: 'Une ligne pour +help',
	help: 'Texte long pour +help exemple',
	run: async (bot, message, args, config) => { /* ... */ }
};
```

Les commandes slash remplacent `helpname` et `help` par `options`, au format
attendu par l'API Discord, et reçoivent une interaction à la place du message :
`run: async (bot, interaction, args, config)`.

Partez de `command.template.js` : il contient déjà le contrôle de permission et
les utilitaires d'affichage.

## Permissions

Chaque commande vérifie les droits de son auteur dans cet ordre, le premier test
qui passe autorisant l'exécution :

1. `owners` de `config.json` — accès total
2. Commandes publiques, si `+setpublic on` est actif et la commande rattachée
3. Whitelist, gérée par `+whitelist`
4. Owners ajoutés en base par `+setowner`
5. Niveaux 1 à 12 : `+setperm <niveau> <rôle>` puis `+setcommand <niveau> <commande>`

Par défaut aucun niveau n'est attribué : seul un owner peut lancer des commandes.

## Commandes

Les paramètres entre chevrons sont obligatoires, ceux entre crochets facultatifs.
`+help` n'affiche à chaque membre que les commandes auxquelles il a accès.

### Modérations — 18

| Commande | Rôle |
| --- | --- |
| `+addrole <mention/id> <@role/id>` | Ajoute un rôle à un membre. |
| `+ban <mention/id> <raison>` | Permet de bannir un membre. |
| `+clear [nombre]` | Permet de supprimer le nombre de messages donné |
| `+delallsanction <mention/id>` | Permet d'effacer toutes les sanctions d'un membre |
| `+delrole <mention/id> <@role/id>` | Retire un rôle à un membre. |
| `+delsanction <mention/id> <nombre>` | Permet de retirer la sanction d'un membre |
| `+derank <mention/id> <raison>` | Permet de derank un membre. |
| `+kick <mention/id> <raison>` | Permet de kick un membre. |
| `+lock [salon]` | Permet de verrouiller un salon |
| `+mute <mention/id> [1s/1m/1h/1d]` | Mute un membre. |
| `+piconly <#salon>` | Permet de définir un salon pour le piconly. |
| `+renew [salon]` | Permet de recréer un salon |
| `+sanction [mention/id]` | Permet de voir la liste des sanctions d'un membre |
| `+unban <id>` | Permet de unban |
| `+unlock [salon]` | Permet de déverrouiller un salon |
| `+unmute <mention/id>` | Retire le timeout d'un membre. |
| `+vmute <mention/id> <durée> <raison>` | Permet de mute une personne en vocal. |
| `+warn <mention/id> <raison>` | Permet de sanctionner un membre |

### Antiraid — 13

| Commande | Rôle |
| --- | --- |
| `+antiban <on/off>` | Active/désactive l'antiban |
| `+antibot <on/off>` | Active/désactive l'antibot |
| `+antichannel <on/off>` | Active/désactive l'antichannel |
| `+antieveryone <on/off>` | Active/désactive l'antieveryone |
| `+antilink <on/off> [invite/all]` | Active ou désactive l'antilink |
| `+antirole <on/off>` | Active/désactive l'antirole |
| `+antispam <on/off> [nombre de messages]` | Active ou désactive l'antispam |
| `+antiupdate <on/off>` | Active/désactive l'antiupdate |
| `+antivanity <on/off>` | Active/désactive l'antivanity |
| `+antiwebhook <on/off>` | Active/désactive l'antiwebhook |
| `+captcha [role]` | Permet de configurer/envoyer le captcha |
| `+protect` | Permet d'affiche l'antiraid |
| `+punish <module> <ban/kick/derank/timeout>` | Permet de gérer les sanctions pour l'antiraid |

### Contact — 10

| Commande | Rôle |
| --- | --- |
| `+add <mention/id>` | Permet d'ajouter une personne au ticket |
| `+close` | Permet de close le ticket |
| `+ppl <@user>` | Envoie le lien PayPal d'un utilisateur |
| `+pplconfig <@user> <lien>` | Configure le lien PayPal d'un utilisateur |
| `+remove <mention/id>` | Permet de retirer une personne du ticket |
| `+rename <message>` | Permet de renommer un ticket |
| `+ticket <catégorie id>` | Permet de configurer les tickets |
| `+ticketoption` | Permet de gérer les catégories de ticket (rôles ping automatiques inclus) |
| `+ticketsuboption` | Permet de gérer les sous-catégories d'une catégorie de ticket (menu affiché uniquement à l'utilisateur après son choix de catégorie) |
| `+tos` | Envoie les conditions de service dans un ticket |

### Logs — 9

| Commande | Rôle |
| --- | --- |
| `+boostlog [off]` | Active/désactive les logs boosts |
| `+configlog <id catégorie/off>` | Crée tous les salons de logs dans une catégorie, visibles par les owners |
| `+messagelog [off]` | Active/désactive les logs messages |
| `+modlog [off]` | Active/désactive les logs de modération |
| `+presetlogs [off]` | Active/désactive les logs prédéfinis |
| `+raidlog [off]` | Active/désactive les logs raid |
| `+rolelog [off]` | Active/désactive les logs rôle |
| `+ticketlog [off]` | Active/désactive les logs ticket |
| `+voicelog [off]` | ACtive/désactive les logs vocals |

### Utilitaires — 22

| Commande | Rôle |
| --- | --- |
| `+calc <calcul>` | Permet de faire un calcul simple |
| `+deletestats` | Supprimer les salons de statistiques |
| `+embed` | Permet de créer un embed |
| `+emoji <emoji>` | Permet de créer un emoji |
| `+gend <messsageId>` | Permet de terminer un giveaway |
| `+ghostping <#1,#etc>` | Permet de configurer le ghostping |
| `+greroll <messageId>` | Permet de prendre un nouveau gagnant pour un giveaway |
| `+gstart <durée> <gagnant> <prix>` | Permet de créer un giveaway |
| `+resetinvites [@user]` | Remet à zéro le compteur d'invitations pour les giveaways |
| `+say <message>` | Permet de faire répéter un message |
| `+setautorole <@role/off>` | Configurer le rôle automatique aux nouveaux membres |
| `+setconfess <salon/off>` | Permet de configurer le salon de confession |
| `+setjoin <salon/off> <message>` | Permet de configurer un message de bienvenue |
| `+setsuggest <salon/off>` | Permet de configurer le salon de suggestions |
| `+setupstats` | Créer les salons de statistiques |
| `+setvouch [salon/off]` | Permet de configurer le salon des avis |
| `+snipe` | Permet d'afficher le dernier message qui a été supprimé |
| `+soutien <clear/role> <texte>` | Permet de configurer le soutien |
| `+tempvoc <off/salon> <catégorie>` | Permet de configurer le salon vocal temporaire |
| `+topinvite` | Affiche le classement des membres ayant le plus d'invitations pour les giveaways |
| `+variable` | Permet d'afficher les variables pour le message de bienvenue |
| `+voicemove <@mention/id>` | Permet de déplacer un membre de vocal |

### Informations — 16

| Commande | Rôle |
| --- | --- |
| `+alladmins` | Permet d'afficher la liste des administrateurs |
| `+allbans` | Permet de voir la liste des membres bannis |
| `+allbots` | Permet de voir la liste des bots |
| `+banner [mention/id]` | Permet d'afficher la bannière d'une personne |
| `+boosters` | Permet de voir la liste des boosters |
| `+help` | Permet d'afficher la liste des commandes |
| `+helpall` | Permet d'afficher la liste des commandes par permissions |
| `+pic [mention/id]` | Permet d'afficher la photo de profil d'une personne |
| `+ping` | Permet d'afficher la latence du bot |
| `+roleinfo <mention/id>` | Affiche des informations sur un rôle |
| `+rolemembers <mention/id>` | Permet d'afficher un rôle avec ses membres |
| `+serverbanner` | Affiche la bannière du serveur |
| `+serverinfo` | Affiche les informations du serveur |
| `+serverpic` | Affiche l'icône du serveur |
| `+userinfo [mention/id]` | Permet d'afficher des informations sur un membre du serveur |
| `+vc` | Permet d'afficher les statistiques du serveur |

### Paramètres — 15

| Commande | Rôle |
| --- | --- |
| `+config [clé] [valeur/reset]` | — |
| `+delcommand [perms] [commande]` | Permet de retirer une commande d'une ou plusieurs permissions |
| `+delperm [perms] [role]` | Permet de retirer un rôle d'une permission |
| `+owner` | Permet de voir la liste des owner |
| `+perms` | Permet de gérer les permissions |
| `+prefix` | Permet de changer le préfixe |
| `+setcolor` | Permet de changer la couleur des embed |
| `+setcommand [perms] [commande]` | Permet d'ajouter plusieurs commandes à une ou plusieurs permissions |
| `+setfooter <nom/reset>` | Permet de choisir le nom affiché dans le bas des panneaux |
| `+setowner <mention/id> [mention/id...]` | Permet d'ajouter des owners |
| `+setperm [perms] [role]` | Permet d'ajouter une permission à un rôle |
| `+setpublic <on/off>` | Active ou désactive les commandes publiques. |
| `+unowner <mention/id>` | Permet de retirer un utilisateur de la liste des owners |
| `+unwhitelist <mention/id>` | Permet de retirer un utilisateur de la whitelist |
| `+whitelist [mention/id]` | Permet de gérer la whitelist |

### Gestions — 4

| Commande | Rôle |
| --- | --- |
| `+activity <listen/play/stream/watch/compet/custom/stop> [texte]` | Permet de changer l'activité du bot |
| `+avatar <url>` | Permet de changer la photo de profil du bot |
| `+name <texte>` | Permet de changer le nom |
| `+presence <online/idle/dnd/invisible>` | Permet de changer le statut du bot |

### Jeux — 1

| Commande | Rôle |
| --- | --- |
| `+snake` | Permet de jouer au snake |

### Commandes slash — 1

| Commande | Rôle |
| --- | --- |
| `/vouch` | Permet de vouch |

## Licence

MIT — voir [LICENSE](LICENSE).
