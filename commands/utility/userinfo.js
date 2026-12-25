const { EmbedBuilder, SlashCommandBuilder } = require('discord.js');

module.exports = {
  category: 'Utility',
  data: new SlashCommandBuilder()
    .setName('userinfo')
    .setDescription('Displays information about a user.')
    .setDMPermission(false)
    .addUserOption((opt) => opt.setName('user').setDescription('User to inspect').setRequired(false)),
  async execute(interaction) {
    const targetUser = interaction.options.getUser('user') || interaction.user;
    const targetMember = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
    const createdUnix = Math.floor(targetUser.createdTimestamp / 1000);

    const embed = new EmbedBuilder()
      .setTitle(targetUser.tag)
      .setColor(targetMember?.displayHexColor && targetMember.displayHexColor !== '#000000' ? targetMember.displayHexColor : 0x5865f2)
      .setThumbnail(targetUser.displayAvatarURL({ size: 256 }))
      .addFields(
        { name: 'User', value: `${targetUser}`, inline: true },
        { name: 'ID', value: `\`${targetUser.id}\``, inline: true },
        { name: 'Bot', value: targetUser.bot ? 'Yes' : 'No', inline: true },
        { name: 'Account Created', value: `<t:${createdUnix}:F> (<t:${createdUnix}:R>)`, inline: false }
      )
      .setTimestamp();

    if (targetMember) {
      if (targetMember.joinedTimestamp) {
        const joinedUnix = Math.floor(targetMember.joinedTimestamp / 1000);
        embed.addFields({
          name: 'Joined Server',
          value: `<t:${joinedUnix}:F> (<t:${joinedUnix}:R>)`,
          inline: false,
        });
      }

      const roles = targetMember.roles.cache
        .filter((r) => r.id !== interaction.guild.id)
        .sort((a, b) => b.position - a.position)
        .map((r) => `<@&${r.id}>`);

      embed.addFields({
        name: `Roles (${roles.length})`,
        value: roles.length > 0 ? roles.join(' ').slice(0, 1024) : 'None',
        inline: false,
      });

      if (targetMember.isCommunicationDisabled() && targetMember.communicationDisabledUntilTimestamp) {
        const untilUnix = Math.floor(targetMember.communicationDisabledUntilTimestamp / 1000);
        embed.addFields({ name: 'Timed Out Until', value: `<t:${untilUnix}:R>`, inline: true });
      }
    }

    await interaction.reply({ embeds: [embed] });
  },
};
