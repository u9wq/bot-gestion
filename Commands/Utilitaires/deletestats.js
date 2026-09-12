import db from '#core/db.js';
import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';

export const command = {
    name: 'deletestats',
	help: 'deletestats',
    helpname: 'deletestats',
    description: 'Supprimer les salons de statistiques',
    run: async (bot, message, args, config) => {
        if (await denyIfNoPerm(message, command.name, config)) return;

        db.get('SELECT * FROM stats WHERE guildId = ?', [message.guild.id], async (err, row) => {
            if (!row) return send(message.channel, notice('Aucun salon stats configuré.', config.color));
            for (const id of [row.memberCh, row.onlineCh, row.vocalCh, row.categoryId]) {
                const ch = message.guild.channels.cache.get(id);
                if (ch) await ch.delete().catch(() => {});
            }
            db.run('DELETE FROM stats WHERE guildId = ?', [message.guild.id]);
            send(message.channel, notice('Salons stats supprimés.', config.color));
        });
    }
};