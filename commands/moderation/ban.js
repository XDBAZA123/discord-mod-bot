const { MessageFlags, PermissionFlagsBits, SlashCommandBuilder } = require('discord.js');
const { logModAction } = require('../../utils/modLogger');
const { checkMemberHierarchy } = require('../../utils/permissions');

module.exports = {
  category: 'Moderation',
  data: new SlashCommandBuilder()
    .setName('ban')
    .setDescription('Bans a user from the server.')
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .setDMPermission(false)
    .addUserOption((opt) => opt.setName('user').setDescription('User to ban').setRequired(true))
    .addStringOption((opt) => opt.setName('reason').setDescription('Reason for the ban').setRequired(false))
    .addIntegerOption((opt) =>
      opt
        .setName('delete_days')
        .setDescription('Days of message history to delete (0–7)')
        .setMinValue(0)
        .setMaxValue(7)
        .setRequired(false)
    ),
  async execute(interaction) {
    if (!interaction.memberPermissions.has(PermissionFlagsBits.BanMembers)) {
      return interaction.reply({ content: 'You need **Ban Members** permission.', flags: MessageFlags.Ephemeral });
    }
    if (!interaction.guild.members.me.permissions.has(PermissionFlagsBits.BanMembers)) {
      return interaction.reply({ content: 'I am missing **Ban Members** permission.', flags: MessageFlags.Ephemeral });
    }

    const targetUser = interaction.options.getUser('user');
    const reason = interaction.options.getString('reason') || 'No reason provided';
    const deleteDays = interaction.options.getInteger('delete_days') ?? 0;

    if (targetUser.id === interaction.user.id) {
      return interaction.reply({ content: 'You cannot ban yourself.', flags: MessageFlags.Ephemeral });
    }
    if (targetUser.id === interaction.client.user.id) {
      return interaction.reply({ content: 'I cannot ban myself.', flags: MessageFlags.Ephemeral });
    }
    if (targetUser.id === interaction.guild.ownerId) {
      return interaction.reply({ content: 'You cannot ban the server owner.', flags: MessageFlags.Ephemeral });
    }

    const targetMember = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
    if (targetMember) {
      const hierarchyError = checkMemberHierarchy(interaction, targetMember, 'ban');
      if (hierarchyError) {
        return interaction.reply({ content: hierarchyError, flags: MessageFlags.Ephemeral });
      }
      await targetUser
        .send(`You have been banned from **${interaction.guild.name}**.\n**Reason:** ${reason}`)
        .catch(() => {});
    }

    await interaction.guild.members.ban(targetUser.id, {
      deleteMessageSeconds: deleteDays * 86400,
      reason: `${reason} | By ${interaction.user.tag}`,
    });

    await logModAction(interaction.guild, {
      action: 'Ban',
      color: 0xed4245,
      target: targetUser,
      moderator: interaction.user,
      reason,
      extraFields: [{ name: 'Messages Deleted', value: `${deleteDays} day(s)`, inline: true }],
    });

    await interaction.reply({
      content: `Banned **${targetUser.tag}** (\`${targetUser.id}\`).\n**Reason:** ${reason}`,
    });
  },
};
