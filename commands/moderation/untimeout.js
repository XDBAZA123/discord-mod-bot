const { MessageFlags, PermissionFlagsBits, SlashCommandBuilder } = require('discord.js');
const { logModAction } = require('../../utils/modLogger');
const { checkMemberHierarchy } = require('../../utils/permissions');

module.exports = {
  category: 'Moderation',
  data: new SlashCommandBuilder()
    .setName('untimeout')
    .setDescription('Removes an active timeout from a member.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .setDMPermission(false)
    .addUserOption((opt) => opt.setName('user').setDescription('Member to remove timeout from').setRequired(true)),
  async execute(interaction) {
    if (!interaction.memberPermissions.has(PermissionFlagsBits.ModerateMembers)) {
      return interaction.reply({ content: 'You need **Moderate Members** permission.', flags: MessageFlags.Ephemeral });
    }
    if (!interaction.guild.members.me.permissions.has(PermissionFlagsBits.ModerateMembers)) {
      return interaction.reply({ content: 'I am missing **Moderate Members** permission.', flags: MessageFlags.Ephemeral });
    }

    const targetUser = interaction.options.getUser('user');
    const targetMember = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
    if (!targetMember) {
      return interaction.reply({ content: 'That user is not in this server.', flags: MessageFlags.Ephemeral });
    }

    const hierarchyError = checkMemberHierarchy(interaction, targetMember, 'untimeout');
    if (hierarchyError) {
      return interaction.reply({ content: hierarchyError, flags: MessageFlags.Ephemeral });
    }

    if (!targetMember.isCommunicationDisabled()) {
      return interaction.reply({ content: `**${targetUser.tag}** is not currently timed out.`, flags: MessageFlags.Ephemeral });
    }

    await targetMember.timeout(null, `Timeout removed by ${interaction.user.tag}`);

    await logModAction(interaction.guild, {
      action: 'Untimeout',
      color: 0x57f287,
      target: targetUser,
      moderator: interaction.user,
      reason: 'Timeout removed manually',
    });

    await interaction.reply({ content: `Removed timeout from **${targetUser.tag}**.` });
  },
};
