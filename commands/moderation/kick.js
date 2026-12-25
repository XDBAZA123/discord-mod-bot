const { MessageFlags, PermissionFlagsBits, SlashCommandBuilder } = require('discord.js');
const { logModAction } = require('../../utils/modLogger');
const { checkMemberHierarchy } = require('../../utils/permissions');

module.exports = {
  category: 'Moderation',
  data: new SlashCommandBuilder()
    .setName('kick')
    .setDescription('Kicks a member from the server.')
    .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers)
    .setDMPermission(false)
    .addUserOption((opt) => opt.setName('user').setDescription('Member to kick').setRequired(true))
    .addStringOption((opt) => opt.setName('reason').setDescription('Reason for the kick').setRequired(false)),
  async execute(interaction) {
    if (!interaction.memberPermissions.has(PermissionFlagsBits.KickMembers)) {
      return interaction.reply({ content: 'You need **Kick Members** permission.', flags: MessageFlags.Ephemeral });
    }
    if (!interaction.guild.members.me.permissions.has(PermissionFlagsBits.KickMembers)) {
      return interaction.reply({ content: 'I am missing **Kick Members** permission.', flags: MessageFlags.Ephemeral });
    }

    const targetUser = interaction.options.getUser('user');
    const reason = interaction.options.getString('reason') || 'No reason provided';

    const targetMember = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
    if (!targetMember) {
      return interaction.reply({ content: 'That user is not in this server.', flags: MessageFlags.Ephemeral });
    }

    const hierarchyError = checkMemberHierarchy(interaction, targetMember, 'kick');
    if (hierarchyError) {
      return interaction.reply({ content: hierarchyError, flags: MessageFlags.Ephemeral });
    }

    await targetUser
      .send(`You have been kicked from **${interaction.guild.name}**.\n**Reason:** ${reason}`)
      .catch(() => {});

    await targetMember.kick(`${reason} | By ${interaction.user.tag}`);

    await logModAction(interaction.guild, {
      action: 'Kick',
      color: 0xe67e22,
      target: targetUser,
      moderator: interaction.user,
      reason,
    });

    await interaction.reply({
      content: `Kicked **${targetUser.tag}** (\`${targetUser.id}\`).\n**Reason:** ${reason}`,
    });
  },
};
