import path from "node:path";
import _sqlite3 from "sqlite3";
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const sqlite3 = _sqlite3.verbose();

// DB_PATH permet de pointer une base jetable : indispensable pour que les tests
// et un serveur de démonstration ne touchent pas la base d'une instance réelle.
// Non renseignée, on garde la base à la racine du projet, comme avant.
const dbPath = process.env.DB_PATH
	? path.resolve(process.env.DB_PATH)
	: path.join(__dirname, '../database.sqlite3');
const db = new sqlite3.Database(dbPath, (err) => {
	if (err) {
		console.error('Database connection error:', err);
		throw err;
	}
	dbcreate();
});

const dbcreate = () => {
	db.serialize(() => {
		const dbcreate = [
			`CREATE TABLE IF NOT EXISTS whitelist (id TEXT PRIMARY KEY)`,
			`CREATE TABLE IF NOT EXISTS ticketoptions (id INTEGER PRIMARY KEY AUTOINCREMENT, guild TEXT, label TEXT, roles TEXT, buyshop INTEGER DEFAULT 0)`,
			`CREATE TABLE IF NOT EXISTS ticketsuboptions (id INTEGER PRIMARY KEY AUTOINCREMENT, guild TEXT, parentId INTEGER, label TEXT, roles TEXT)`,
			`CREATE TABLE IF NOT EXISTS ticket (guild TEXT PRIMARY KEY, category TEXT)`,
			`CREATE TABLE IF NOT EXISTS paypallinks (userId TEXT PRIMARY KEY, paypal TEXT)`,
			`CREATE TABLE IF NOT EXISTS owner (id TEXT PRIMARY KEY)`,
			`CREATE TABLE IF NOT EXISTS suggestcooldown (userId TEXT, guildId TEXT, lastSuggest TEXT, PRIMARY KEY (userId, guildId))`,
			`CREATE TABLE IF NOT EXISTS vouchcooldown (userId TEXT, guildId TEXT, lastVouch TEXT, PRIMARY KEY (userId, guildId))`,
			`CREATE TABLE IF NOT EXISTS vmutes (guild TEXT, userId TEXT, fin INTEGER, PRIMARY KEY (guild, userId))`,
			`CREATE TABLE IF NOT EXISTS rappels (id INTEGER PRIMARY KEY AUTOINCREMENT, guild TEXT, channel TEXT, userId TEXT, message TEXT, cree INTEGER, fin INTEGER)`,
			`CREATE TABLE IF NOT EXISTS blacklist (id TEXT PRIMARY KEY)`,
			`CREATE TABLE IF NOT EXISTS ghostping (guild TEXT PRIMARY KEY, channels TEXT)`,
			`CREATE TABLE IF NOT EXISTS soutien (guild TEXT PRIMARY KEY, id TEXT, texte TEXT)`,
			`CREATE TABLE IF NOT EXISTS public (statut TEXT, guild TEXT, PRIMARY KEY (statut, guild))`,
			`CREATE TABLE IF NOT EXISTS permissions (perm INTEGER, id TEXT, guild TEXT, PRIMARY KEY (perm, id, guild))`,
			`CREATE TABLE IF NOT EXISTS cmdperm (perm INTEGER, command TEXT, guild TEXT, PRIMARY KEY (perm, command, guild))`,
			`CREATE TABLE IF NOT EXISTS sanctions (id INTEGER PRIMARY KEY AUTOINCREMENT, userId TEXT, raison TEXT, date TEXT, guild TEXT)`,
			`CREATE TABLE IF NOT EXISTS logs (guild TEXT PRIMARY KEY, channels TEXT)`,
			`CREATE TABLE IF NOT EXISTS punish (guild TEXT, module TEXT,punition TEXT,PRIMARY KEY (guild, module))`,
			`CREATE TABLE IF NOT EXISTS tempvoc (guildId TEXT PRIMARY KEY, channel TEXT, category TEXT)`,
			`CREATE TABLE IF NOT EXISTS autorole (guildId TEXT PRIMARY KEY, roleId TEXT)`,
			`CREATE TABLE IF NOT EXISTS Confess (guildId TEXT PRIMARY KEY, channel TEXT)`,
			`CREATE TABLE IF NOT EXISTS stats (guildId TEXT PRIMARY KEY, categoryId TEXT, memberCh TEXT, onlineCh TEXT, vocalCh TEXT)`,
			`CREATE TABLE IF NOT EXISTS giveaway_invites (guildId TEXT, userId TEXT, invites INTEGER DEFAULT 0, PRIMARY KEY (guildId, userId))`,
			`CREATE TABLE IF NOT EXISTS confesslogs (guildId TEXT, userId TEXT, message TEXT)`,
			`CREATE TABLE IF NOT EXISTS Suggest (guildId TEXT PRIMARY KEY, channel TEXT)`,
			`CREATE TABLE IF NOT EXISTS joinsettings (guildId TEXT PRIMARY KEY, channel TEXT, message TEXT)`,
			`CREATE TABLE IF NOT EXISTS piconly_channels (
        guild TEXT NOT NULL,
        channel_id TEXT PRIMARY KEY
      )`,
			`CREATE TABLE IF NOT EXISTS captcha (guild TEXT PRIMARY KEY, id TEXT)`,
			`CREATE TABLE IF NOT EXISTS vouch (guild TEXT PRIMARY KEY, total INTEGER DEFAULT 0)`,
			`CREATE TABLE IF NOT EXISTS tempvoc_channels (channelId TEXT PRIMARY KEY, guildId TEXT)`,
			`CREATE TABLE IF NOT EXISTS ticketchannel (channelId TEXT PRIMARY KEY)`,
			`CREATE TABLE IF NOT EXISTS panelfooter (guild TEXT PRIMARY KEY, name TEXT)`,
			`CREATE TABLE IF NOT EXISTS botpresence (id INTEGER PRIMARY KEY CHECK (id = 1), type TEXT, text TEXT, url TEXT, status TEXT)`,
			`CREATE TABLE IF NOT EXISTS vouchchannel (guild TEXT PRIMARY KEY, channel TEXT)`,
			`CREATE TABLE IF NOT EXISTS tos (guild TEXT PRIMARY KEY, titre TEXT, texte TEXT)`,
			`CREATE TABLE IF NOT EXISTS antiraid (
  guild TEXT PRIMARY KEY, 
  antilink INTEGER DEFAULT 0, 
  type TEXT DEFAULT 'all',
  antispam INTEGER DEFAULT 0,
  nombremessage INTEGER DEFAULT 3,
  sous INTEGER DEFAULT 10,
  timeout INTEGER DEFAULT 60000,
  antichannel INTEGER DEFAULT 0,
  antivanity INTEGER DEFAULT 0,
  antiwebhook INTEGER DEFAULT 0,
  antibot INTEGER DEFAULT 0,
  antieveryone INTEGER DEFAULT 0,
  antirole INTEGER DEFAULT 0,
  antiban INTEGER DEFAULT 0,
  antiupdate INTEGER DEFAULT 0
)`
		];

		dbcreate.forEach(query => {
			db.run(query);
		});

		// Colonnes ajoutees apres coup : CREATE TABLE IF NOT EXISTS ne les pose pas
		// sur une table deja creee. L'erreur "duplicate column" est normale ensuite.
		const migrations = [
			'ALTER TABLE antiraid ADD COLUMN antitoken INTEGER DEFAULT 0',
			'ALTER TABLE antiraid ADD COLUMN antitokenjours INTEGER DEFAULT 7'
		];

		migrations.forEach(query => db.run(query, (err) => {
			if (err && !err.message.includes('duplicate column')) {
				console.error('Migration echouee :', query, err.message);
			}
		}));
	});
};

export default db;