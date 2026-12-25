const { MessageFlags, PermissionFlagsBits, SlashCommandBuilder } = require('discord.js');
const { logModAction } = require('../../utils/modLogger');
const { checkMemberHierarchy } = require('../../utils/permissions');

module.exports = {
  category: 'Moderation',
  data: new SlashCommandBuilder()
    .setName('timeout')
    .setDescription('Times out a member for a specified number of minutes.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .setDMPermission(false)
    .addUserOption((opt) => opt.setName('user').setDescription('Member to time out').setRequired(true))
    .addIntegerOption((opt) =>
      opt
        .setName('duration_minutes')
        .setDescription('Timeout duration in minutes (1–40320)')
        .setMinValue(1)
        .setMaxValue(40320)
        .setRequired(true)
    )
    .addStringOption((opt) => opt.setName('reason').setDescription('Reason for the timeout').setRequired(false)),
  async execute(interaction) {
    if (!interaction.memberPermissions.has(PermissionFlagsBits.ModerateMembers)) {
      return interaction.reply({ content: 'You need **Moderate Members** permission.', flags: MessageFlags.Ephemeral });
    }
    if (!interaction.guild.members.me.permissions.has(PermissionFlagsBits.ModerateMembers)) {
      return interaction.reply({ content: 'I am missing **Moderate Members** permission.', flags: MessageFlags.Ephemeral });
    }

    const targetUser = interaction.options.getUser('user');
    const minutes = interaction.options.getInteger('duration_minutes');
    const reason = interaction.options.getString('reason') || 'No reason provided';

    const targetMember = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
    if (!targetMember) {
      return interaction.reply({ content: 'That user is not in this server.', flags: MessageFlags.Ephemeral });
    }

    const hierarchyError = checkMemberHierarchy(interaction, targetMember, 'timeout');
    if (hierarchyError) {
      return interaction.reply({ content: hierarchyError, flags: MessageFlags.Ephemeral });
    }

    if (targetMember.permissions.has(PermissionFlagsBits.Administrator)) {
      return interaction.reply({
        content: 'Administrators cannot be timed out by Discord.',
        flags: MessageFlags.Ephemeral,
      });
    }

    const durationMs = minutes * 60 * 1000;
    const untilUnix = Math.floor((Date.now() + durationMs) / 1000);

    await targetMember.timeout(durationMs, `${reason} | By ${interaction.user.tag}`);

    await logModAction(interaction.guild, {
      action: 'Timeout',
      color: 0xf1c40f,
      target: targetUser,
      moderator: interaction.user,
      reason,
      extraFields: [
        { name: 'Duration', value: `${minutes} minute(s)`, inline: true },
        { name: 'Expires', value: `<t:${untilUnix}:R>`, inline: true },
      ],
    });

    await interaction.reply({
      content: `Timed out **${targetUser.tag}** for **${minutes} minute(s)** (expires <t:${untilUnix}:R>).\n**Reason:** ${reason}`,
    });
  },
};
