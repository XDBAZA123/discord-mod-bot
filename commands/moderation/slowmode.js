const { MessageFlags, PermissionFlagsBits, SlashCommandBuilder } = require('discord.js');
const { logModAction } = require('../../utils/modLogger');

module.exports = {
  category: 'Moderation',
  data: new SlashCommandBuilder()
    .setName('slowmode')
    .setDescription('Sets slowmode delay for the current channel (0 to disable).')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
    .setDMPermission(false)
    .addIntegerOption((opt) =>
      opt
        .setName('seconds')
        .setDescription('Delay between messages in seconds (0–21600)')
        .setMinValue(0)
        .setMaxValue(21600)
        .setRequired(true)
    ),
  async execute(interaction) {
    if (!interaction.memberPermissions.has(PermissionFlagsBits.ManageChannels)) {
      return interaction.reply({ content: 'You need **Manage Channels** permission.', flags: MessageFlags.Ephemeral });
    }

    const botPerms = interaction.channel.permissionsFor(interaction.guild.members.me);
    if (!botPerms?.has(PermissionFlagsBits.ManageChannels)) {
      return interaction.reply({
        content: 'I am missing **Manage Channels** permission in this channel.',
        flags: MessageFlags.Ephemeral,
      });
    }

    const seconds = interaction.options.getInteger('seconds');
    await interaction.channel.setRateLimitPerUser(seconds, `Slowmode updated by ${interaction.user.tag}`);

    await logModAction(interaction.guild, {
      action: 'Slowmode',
      color: 0x3498db,
      moderator: interaction.user,
      reason: seconds === 0 ? `Disabled slowmode in ${interaction.channel}` : `Set slowmode to ${seconds}s in ${interaction.channel}`,
    });

    await interaction.reply({
      content: seconds === 0 ? 'Slowmode has been **disabled** for this channel.' : `Slowmode set to **${seconds} second(s)**.`,
    });
  },
};
