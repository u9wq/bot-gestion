import db from '#core/db.js';
import { denyIfNoPerm } from '#core/perms.js';
import { notice, send } from '#core/ui.js';
import { refusRoleAutomatique } from '#core/cibles.js';

export const command = {
    name: 'setautorole',
	help: 'setautorole <@role/off>',
    helpname: 'setautorole <@role/off>',
    description: 'Configurer le rôle automatique aux nouveaux membres',
    run: async (bot, message, args, config) => {
        if (await denyIfNoPerm(message, command.name, config)) return;

        const arg = message.content.trim().split(/ +/g);

        if (arg[1]?.toLowerCase() === 'off') {
            db.run('DELETE FROM autorole WHERE guildId = ?', [message.guild.id]);
            return send(message.channel, notice('Rôle automatique désactivé.', config.color));
        }

        const role = message.mentions.roles.first() || message.guild.roles.cache.get(arg[1]);
        if (!role) return send(message.channel, notice(`Usage : \`${config.prefix}setautorole <@role/off>\``, config.color));

        const refus = await refusRoleAutomatique(message, role, config);
        if (refus) return send(message.channel, notice(refus, config.color), { allowedMentions: { parse: [] } });

        db.get('SELECT guildId FROM autorole WHERE guildId = ?', [message.guild.id], (err, row) => {
            if (!row) {
                db.run('INSERT INTO autorole (guildId, roleId) VALUES (?, ?)', [message.guild.id, role.id]);
            } else {
                db.run('UPDATE autorole SET roleId = ? WHERE guildId = ?', [role.id, message.guild.id]);
            }
            send(message.channel, notice(`Rôle automatique configuré : **${role.name}**`, config.color));
        });
    }
};