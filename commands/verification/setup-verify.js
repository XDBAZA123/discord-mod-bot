const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  EmbedBuilder,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder,
} = require('discord.js');
const { config, isValidId } = require('../../utils/config');

module.exports = {
  category: 'Verification',
  data: new SlashCommandBuilder()
    .setName('setup-verify')
    .setDescription('Posts the server verification embed and button.')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .setDMPermission(false)
    .addChannelOption((option) =>
      option
        .setName('channel')
        .setDescription('Channel to send the panel to (defaults to configured verificationChannelId or current channel)')
        .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
        .setRequired(false)
    ),
  async execute(interaction) {
    if (!interaction.memberPermissions.has(PermissionFlagsBits.Administrator)) {
      return interaction.reply({
        content: 'Only administrators can use this command.',
        flags: MessageFlags.Ephemeral,
      });
    }

    let targetChannel = interaction.options.getChannel('channel');
    if (!targetChannel && isValidId(config.verificationChannelId)) {
      targetChannel = await interaction.guild.channels
        .fetch(config.verificationChannelId)
        .catch(() => null);
    }
    if (!targetChannel) targetChannel = interaction.channel;

    const botPerms = targetChannel.permissionsFor(interaction.guild.members.me);
    if (
      !botPerms?.has([
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.EmbedLinks,
      ])
    ) {
      return interaction.reply({
        content: `I need **View Channel**, **Send Messages**, and **Embed Links** permissions in ${targetChannel}.`,
        flags: MessageFlags.Ephemeral,
      });
    }

    const embed = new EmbedBuilder()
      .setTitle(`Verify for ${interaction.guild.name}`)
      .setDescription(
        'Welcome! To gain access to the server, please click the **Verify** button below and fill out the short form.\n\n' +
          '• **Your Name**\n' +
          '• **Who invited you to the server?**\n\n' +
          'A staff member will review your application shortly.'
      )
      .setColor(0x5865f2)
      .setThumbnail(interaction.guild.iconURL({ size: 256 }))
      .setFooter({ text: 'Click Verify below to begin' });

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('verify_start')
        .setLabel('Verify')
        .setStyle(ButtonStyle.Success)
        .setEmoji('✅')
    );

    await targetChannel.send({ embeds: [embed], components: [row] });

    await interaction.reply({
      content: `Verification panel sent to ${targetChannel}.`,
      flags: MessageFlags.Ephemeral,
    });
  },
};
