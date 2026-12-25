const { MessageFlags, PermissionFlagsBits, SlashCommandBuilder } = require('discord.js');
const { logModAction } = require('../../utils/modLogger');

module.exports = {
  category: 'Moderation',
  data: new SlashCommandBuilder()
    .setName('lock')
    .setDescription('Locks the current channel by denying Send Messages for @everyone.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
    .setDMPermission(false),
  async execute(interaction) {
    if (!interaction.memberPermissions.has(PermissionFlagsBits.ManageChannels)) {
      return interaction.reply({ content: 'You need **Manage Channels** permission.', flags: MessageFlags.Ephemeral });
    }

    if (interaction.channel.isThread()) {
      return interaction.reply({ content: 'Use thread archive/lock settings for threads.', flags: MessageFlags.Ephemeral });
    }

    const botPerms = interaction.channel.permissionsFor(interaction.guild.members.me);
    if (!botPerms?.has(PermissionFlagsBits.ManageChannels)) {
      return interaction.reply({
        content: 'I am missing **Manage Channels** permission in this channel.',
        flags: MessageFlags.Ephemeral,
      });
    }

    await interaction.channel.permissionOverwrites.edit(
      interaction.guild.roles.everyone,
      { SendMessages: false },
      { reason: `Channel locked by ${interaction.user.tag}` }
    );

    await logModAction(interaction.guild, {
      action: 'Channel Locked',
      color: 0xed4245,
      moderator: interaction.user,
      reason: `Locked ${interaction.channel}`,
    });

    await interaction.reply({ content: 'This channel has been **locked** for `@everyone`.' });
  },
};
