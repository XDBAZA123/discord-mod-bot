const { MessageFlags, PermissionFlagsBits, SlashCommandBuilder } = require('discord.js');
const { logModAction } = require('../../utils/modLogger');

module.exports = {
  category: 'Moderation',
  data: new SlashCommandBuilder()
    .setName('role')
    .setDescription('Adds or removes a role from a member.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
    .setDMPermission(false)
    .addSubcommand((sub) =>
      sub
        .setName('add')
        .setDescription('Adds a role to a member.')
        .addUserOption((opt) => opt.setName('user').setDescription('Member to update').setRequired(true))
        .addRoleOption((opt) => opt.setName('role').setDescription('Role to add').setRequired(true))
    )
    .addSubcommand((sub) =>
      sub
        .setName('remove')
        .setDescription('Removes a role from a member.')
        .addUserOption((opt) => opt.setName('user').setDescription('Member to update').setRequired(true))
        .addRoleOption((opt) => opt.setName('role').setDescription('Role to remove').setRequired(true))
    ),
  async execute(interaction) {
    if (!interaction.memberPermissions.has(PermissionFlagsBits.ManageRoles)) {
      return interaction.reply({ content: 'You need **Manage Roles** permission.', flags: MessageFlags.Ephemeral });
    }

    const botMember = interaction.guild.members.me;
    if (!botMember.permissions.has(PermissionFlagsBits.ManageRoles)) {
      return interaction.reply({ content: 'I am missing **Manage Roles** permission.', flags: MessageFlags.Ephemeral });
    }

    const sub = interaction.options.getSubcommand();
    const targetUser = interaction.options.getUser('user');
    const role = interaction.options.getRole('role');

    if (role.id === interaction.guild.id) {
      return interaction.reply({ content: 'Cannot modify the `@everyone` role.', flags: MessageFlags.Ephemeral });
    }
    if (role.managed) {
      return interaction.reply({ content: `**${role.name}** is managed by an integration and cannot be assigned manually.`, flags: MessageFlags.Ephemeral });
    }
    if (role.position >= botMember.roles.highest.position) {
      return interaction.reply({
        content: `I cannot manage **${role.name}** because it is equal to or higher than my highest role.`,
        flags: MessageFlags.Ephemeral,
      });
    }
    if (
      interaction.member.id !== interaction.guild.ownerId &&
      role.position >= interaction.member.roles.highest.position
    ) {
      return interaction.reply({
        content: `You cannot manage **${role.name}** because it is equal to or higher than your highest role.`,
        flags: MessageFlags.Ephemeral,
      });
    }

    const targetMember = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
    if (!targetMember) {
      return interaction.reply({ content: 'That user is not in this server.', flags: MessageFlags.Ephemeral });
    }

    if (sub === 'add') {
      if (targetMember.roles.cache.has(role.id)) {
        return interaction.reply({ content: `**${targetUser.tag}** already has ${role}.`, flags: MessageFlags.Ephemeral });
      }
      await targetMember.roles.add(role, `Added by ${interaction.user.tag}`);

      await logModAction(interaction.guild, {
        action: 'Role Added',
        color: 0x57f287,
        target: targetUser,
        moderator: interaction.user,
        reason: `Added role @${role.name}`,
      });

      return interaction.reply({ content: `Added ${role} to **${targetUser.tag}**.` });
    }

    if (!targetMember.roles.cache.has(role.id)) {
      return interaction.reply({ content: `**${targetUser.tag}** does not have ${role}.`, flags: MessageFlags.Ephemeral });
    }
    await targetMember.roles.remove(role, `Removed by ${interaction.user.tag}`);

    await logModAction(interaction.guild, {
      action: 'Role Removed',
      color: 0xe67e22,
      target: targetUser,
      moderator: interaction.user,
      reason: `Removed role @${role.name}`,
    });

    return interaction.reply({ content: `Removed ${role} from **${targetUser.tag}**.` });
  },
};
