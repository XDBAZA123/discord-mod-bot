const { MessageFlags, PermissionFlagsBits, SlashCommandBuilder } = require('discord.js');
const { logModAction } = require('../../utils/modLogger');

module.exports = {
  category: 'Moderation',
  data: new SlashCommandBuilder()
    .setName('unban')
    .setDescription('Unbans a user by their Discord ID.')
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .setDMPermission(false)
    .addStringOption((opt) => opt.setName('user_id').setDescription('Discord ID of the banned user').setRequired(true))
    .addStringOption((opt) => opt.setName('reason').setDescription('Reason for the unban').setRequired(false)),
  async execute(interaction) {
    if (!interaction.memberPermissions.has(PermissionFlagsBits.BanMembers)) {
      return interaction.reply({ content: 'You need **Ban Members** permission.', flags: MessageFlags.Ephemeral });
    }
    if (!interaction.guild.members.me.permissions.has(PermissionFlagsBits.BanMembers)) {
      return interaction.reply({ content: 'I am missing **Ban Members** permission.', flags: MessageFlags.Ephemeral });
    }

    const userId = interaction.options.getString('user_id').trim();
    const reason = interaction.options.getString('reason') || 'No reason provided';

    if (!/^\d{17,20}$/.test(userId)) {
      return interaction.reply({ content: 'Please provide a valid Discord User ID.', flags: MessageFlags.Ephemeral });
    }

    const banEntry = await interaction.guild.bans.fetch(userId).catch(() => null);
    if (!banEntry) {
      return interaction.reply({ content: `User ID \`${userId}\` is not banned in this server.`, flags: MessageFlags.Ephemeral });
    }

    await interaction.guild.members.unban(userId, `${reason} | By ${interaction.user.tag}`);

    await logModAction(interaction.guild, {
      action: 'Unban',
      color: 0x57f287,
      target: banEntry.user,
      moderator: interaction.user,
      reason,
    });

    await interaction.reply({
      content: `Unbanned **${banEntry.user.tag}** (\`${userId}\`).\n**Reason:** ${reason}`,
    });
  },
};
