const { MessageFlags, PermissionFlagsBits, SlashCommandBuilder } = require('discord.js');
const { logModAction } = require('../../utils/modLogger');

module.exports = {
  category: 'Moderation',
  data: new SlashCommandBuilder()
    .setName('unlock')
    .setDescription('Unlocks the current channel by resetting Send Messages for @everyone.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
    .setDMPermission(false),
  async execute(interaction) {
    if (!interaction.memberPermissions.has(PermissionFlagsBits.ManageChannels)) {
      return interaction.reply({ content: 'You need **Manage Channels** permission.', flags: MessageFlags.Ephemeral });
    }

    if (interaction.channel.isThread()) {
      return interaction.reply({ content: 'Use thread settings to unlock threads.', flags: MessageFlags.Ephemeral });
    }

    const botPerms = interaction.channel.permissionsFor(interaction.guild.members.me);
    if (!botPerms?.has(PermissionFlagsBits.ManageChannels)) {
      return interaction.reply({
        content: 'I am missing **Manage Channels** permission in this channel.',
        flags: MessageFlags.Ephemeral,
      });
    }

    // Setting SendMessages to null restores inherit so private categories stay protected
    await interaction.channel.permissionOverwrites.edit(
      interaction.guild.roles.everyone,
      { SendMessages: null },
      { reason: `Channel unlocked by ${interaction.user.tag}` }
    );

    await logModAction(interaction.guild, {
      action: 'Channel Unlocked',
      color: 0x57f287,
      moderator: interaction.user,
      reason: `Unlocked ${interaction.channel}`,
    });

    await interaction.reply({ content: 'This channel has been **unlocked** for `@everyone`.' });
  },
};
