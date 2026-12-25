const { MessageFlags, PermissionFlagsBits, SlashCommandBuilder } = require('discord.js');
const { addWarning } = require('../../utils/warningsStore');
const { logModAction } = require('../../utils/modLogger');
const { checkMemberHierarchy } = require('../../utils/permissions');

module.exports = {
  category: 'Moderation',
  data: new SlashCommandBuilder()
    .setName('warn')
    .setDescription('Issues a persistent warning to a member.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .setDMPermission(false)
    .addUserOption((opt) => opt.setName('user').setDescription('Member to warn').setRequired(true))
    .addStringOption((opt) => opt.setName('reason').setDescription('Reason for the warning').setRequired(true)),
  async execute(interaction) {
    if (!interaction.memberPermissions.has(PermissionFlagsBits.ModerateMembers)) {
      return interaction.reply({ content: 'You need **Moderate Members** permission.', flags: MessageFlags.Ephemeral });
    }

    const targetUser = interaction.options.getUser('user');
    const reason = interaction.options.getString('reason').trim();

    const targetMember = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
    if (!targetMember) {
      return interaction.reply({ content: 'That user is not in this server.', flags: MessageFlags.Ephemeral });
    }

    const hierarchyError = checkMemberHierarchy(interaction, targetMember, 'warn');
    if (hierarchyError) {
      return interaction.reply({ content: hierarchyError, flags: MessageFlags.Ephemeral });
    }

    const { entry, total } = addWarning(interaction.guild.id, targetUser.id, interaction.user.id, reason);

    await targetUser
      .send(`You have been warned in **${interaction.guild.name}**.\n**Reason:** ${reason}\n**Total Warnings:** ${total}`)
      .catch(() => {});

    await logModAction(interaction.guild, {
      action: 'Warn',
      color: 0xf1c40f,
      target: targetUser,
      moderator: interaction.user,
      reason,
      extraFields: [
        { name: 'Warning ID', value: `\`${entry.id}\``, inline: true },
        { name: 'Total Warnings', value: `${total}`, inline: true },
      ],
    });

    await interaction.reply({
      content: `Warned **${targetUser.tag}** (\`${entry.id}\`). They now have **${total}** warning(s).\n**Reason:** ${reason}`,
    });
  },
};
