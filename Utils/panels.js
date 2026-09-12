import { ButtonBuilder, ButtonStyle } from 'discord.js';
import { panel, accentFor, footerText } from '#core/ui.js';
export { refreshPanel } from '#core/panel.js';

export async function suggestPanel(guild, config) {
	return panel({
		title: config.suggestTitre,
		body: config.suggestDescription,
		accent: accentFor(config, 'suggest'),
		accessory: new ButtonBuilder()
			.setCustomId('suggest_open')
			.setLabel(config.suggestBouton)
			.setStyle(ButtonStyle.Primary),
		footer: await footerText(guild, config)
	});
}

export async function confessPanel(guild, config) {
	return panel({
		title: config.confessTitre,
		body: config.confessDescription,
		accent: accentFor(config, 'confess'),
		accessory: new ButtonBuilder()
			.setCustomId('confess_open')
			.setLabel(config.confessBouton)
			.setStyle(ButtonStyle.Primary),
		footer: await footerText(guild, config)
	});
}
