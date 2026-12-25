const { EmbedBuilder } = require('discord.js');
const { config, isValidId } = require('./config');

/**
 * Sends a formatted moderation log embed to the configured mod-log channel.
 * Fails silently with a console warning if unconfigured or inaccessible.
 */
async function logModAction(guild, { action, color = 0x5865f2, target, moderator, reason, extraFields = [] }) {
  if (!guild || !isValidId(config.modLogChannelId)) return;

  try {
    const channel = await guild.channels.fetch(config.modLogChannelId).catch(() => null);
    if (!channel || !channel.isTextBased()) {
      console.warn(`[MOD-LOG] Channel ${config.modLogChannelId} not found or not text-based.`);
      return;
    }

    const embed = new EmbedBuilder()
      .setTitle(`Moderation Log — ${action}`)
      .setColor(color)
      .setTimestamp();

    if (target) {
      embed.addFields({
        name: 'Target',
        value: `<@${target.id}> (\`${target.tag || target.username || target.id}\`)`,
        inline: true,
      });
      embed.setFooter({ text: `Target ID: ${target.id}` });
    }

    if (moderator) {
      embed.addFields({
        name: 'Moderator',
        value: `<@${moderator.id}> (\`${moderator.tag || moderator.username}\`)`,
        inline: true,
      });
    }

    if (reason) {
      embed.addFields({
        name: 'Reason',
        value: reason.slice(0, 1024),
        inline: false,
      });
    }

    if (extraFields.length > 0) {
      embed.addFields(...extraFields);
    }

    await channel.send({ embeds: [embed] });
  } catch (error) {
    console.error('[MOD-LOG] Failed to send mod log embed:', error);
  }
}

module.exports = { logModAction };
