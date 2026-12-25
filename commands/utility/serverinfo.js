const { EmbedBuilder, SlashCommandBuilder } = require('discord.js');

module.exports = {
  category: 'Utility',
  data: new SlashCommandBuilder()
    .setName('serverinfo')
    .setDescription('Displays information about this server.')
    .setDMPermission(false),
  async execute(interaction) {
    const { guild } = interaction;
    const createdUnix = Math.floor(guild.createdTimestamp / 1000);

    const embed = new EmbedBuilder()
      .setTitle(guild.name)
      .setColor(0x5865f2)
      .setThumbnail(guild.iconURL({ size: 256 }))
      .addFields(
        { name: 'Server ID', value: `\`${guild.id}\``, inline: true },
        { name: 'Owner', value: `<@${guild.ownerId}>`, inline: true },
        { name: 'Members', value: `${guild.memberCount}`, inline: true },
        { name: 'Roles', value: `${guild.roles.cache.size}`, inline: true },
        { name: 'Channels', value: `${guild.channels.cache.size}`, inline: true },
        {
          name: 'Boosts',
          value: `Level ${guild.premiumTier} (${guild.premiumSubscriptionCount || 0})`,
          inline: true,
        },
        { name: 'Created', value: `<t:${createdUnix}:F> (<t:${createdUnix}:R>)`, inline: false }
      )
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  },
};
