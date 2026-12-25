const { MessageFlags, PermissionFlagsBits, SlashCommandBuilder } = require('discord.js');
const { logModAction } = require('../../utils/modLogger');

module.exports = {
  category: 'Moderation',
  data: new SlashCommandBuilder()
    .setName('purge')
    .setDescription('Bulk deletes 1–100 recent messages (optionally filtered by user).')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .setDMPermission(false)
    .addIntegerOption((opt) =>
      opt
        .setName('amount')
        .setDescription('Number of messages to delete (1–100)')
        .setMinValue(1)
        .setMaxValue(100)
        .setRequired(true)
    )
    .addUserOption((opt) =>
      opt.setName('user').setDescription('Only delete messages sent by this user').setRequired(false)
    ),
  async execute(interaction) {
    if (!interaction.memberPermissions.has(PermissionFlagsBits.ManageMessages)) {
      return interaction.reply({ content: 'You need **Manage Messages** permission.', flags: MessageFlags.Ephemeral });
    }

    const botPerms = interaction.channel.permissionsFor(interaction.guild.members.me);
    if (!botPerms?.has(PermissionFlagsBits.ManageMessages)) {
      return interaction.reply({
        content: 'I am missing **Manage Messages** permission in this channel.',
        flags: MessageFlags.Ephemeral,
      });
    }

    const amount = interaction.options.getInteger('amount');
    const filterUser = interaction.options.getUser('user');

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    let deleted;
    if (filterUser) {
      const fetched = await interaction.channel.messages.fetch({ limit: 100 });
      const matching = [...fetched.filter((msg) => msg.author.id === filterUser.id).values()].slice(0, amount);
      if (matching.length === 0) {
        return interaction.editReply({
          content: `No recent messages found from **${filterUser.tag}** in the last 100 messages.`,
        });
      }
      deleted = await interaction.channel.bulkDelete(matching, true);
    } else {
      deleted = await interaction.channel.bulkDelete(amount, true);
    }

    await logModAction(interaction.guild, {
      action: 'Purge',
      color: 0x3498db,
      moderator: interaction.user,
      reason: `Deleted ${deleted.size} message(s) in #${interaction.channel.name}`,
      extraFields: filterUser
        ? [{ name: 'Filtered User', value: `${filterUser} (\`${filterUser.tag}\`)`, inline: true }]
        : [],
    });

    await interaction.editReply({
      content:
        `Deleted **${deleted.size}** message(s)` +
        (filterUser ? ` from **${filterUser.tag}**` : '') +
        '.\n*(Note: Discord cannot bulk-delete messages older than 14 days.)*',
    });
  },
};
