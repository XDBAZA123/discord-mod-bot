const {
  ChannelType,
  EmbedBuilder,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder,
} = require('discord.js');

module.exports = {
  category: 'Utility',
  data: new SlashCommandBuilder()
    .setName('announce')
    .setDescription('Sends a styled announcement embed to a chosen channel.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .setDMPermission(false)
    .addChannelOption((opt) =>
      opt
        .setName('channel')
        .setDescription('Target channel')
        .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
        .setRequired(true)
    )
    .addStringOption((opt) => opt.setName('title').setDescription('Announcement title').setRequired(true))
    .addStringOption((opt) =>
      opt
        .setName('message')
        .setDescription('Announcement body (use \\n for line breaks)')
        .setRequired(true)
    ),
  async execute(interaction) {
    if (!interaction.memberPermissions.has(PermissionFlagsBits.ManageMessages)) {
      return interaction.reply({ content: 'You need **Manage Messages** permission.', flags: MessageFlags.Ephemeral });
    }

    const channel = interaction.options.getChannel('channel');
    const title = interaction.options.getString('title').trim();
    const messageBody = interaction.options.getString('message').replace(/\\n/g, '\n');

    const botPerms = channel.permissionsFor(interaction.guild.members.me);
    if (
      !botPerms?.has([
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.EmbedLinks,
      ])
    ) {
      return interaction.reply({
        content: `I need **View Channel**, **Send Messages**, and **Embed Links** permissions in ${channel}.`,
        flags: MessageFlags.Ephemeral,
      });
    }

    const embed = new EmbedBuilder()
      .setTitle(title.slice(0, 256))
      .setDescription(messageBody.slice(0, 4096))
      .setColor(0x5865f2)
      .setFooter({ text: `Announcement by ${interaction.user.tag}` })
      .setTimestamp();

    await channel.send({ embeds: [embed] });
    await interaction.reply({ content: `Announcement posted in ${channel}.`, flags: MessageFlags.Ephemeral });
  },
};
