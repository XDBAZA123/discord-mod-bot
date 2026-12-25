const { MessageFlags, PermissionFlagsBits, SlashCommandBuilder } = require('discord.js');
const { clearWarnings } = require('../../utils/warningsStore');
const { logModAction } = require('../../utils/modLogger');

module.exports = {
  category: 'Moderation',
  data: new SlashCommandBuilder()
    .setName('clearwarnings')
    .setDescription('Clears all saved warnings for a user.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .setDMPermission(false)
    .addUserOption((opt) => opt.setName('user').setDescription('User whose warnings to clear').setRequired(true)),
  async execute(interaction) {
    if (!interaction.memberPermissions.has(PermissionFlagsBits.ModerateMembers)) {
      return interaction.reply({ content: 'You need **Moderate Members** permission.', flags: MessageFlags.Ephemeral });
    }

    const targetUser = interaction.options.getUser('user');
    const clearedCount = clearWarnings(interaction.guild.id, targetUser.id);

    if (clearedCount === 0) {
      return interaction.reply({
        content: `**${targetUser.tag}** has no warnings to clear.`,
        flags: MessageFlags.Ephemeral,
      });
    }

    await logModAction(interaction.guild, {
      action: 'Clear Warnings',
      color: 0x57f287,
      target: targetUser,
      moderator: interaction.user,
      reason: `Cleared ${clearedCount} warning(s)`,
    });

    await interaction.reply({
      content: `Cleared **${clearedCount}** warning(s) for **${targetUser.tag}**.`,
    });
  },
};
