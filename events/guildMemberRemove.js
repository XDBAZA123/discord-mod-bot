const { EmbedBuilder, Events } = require('discord.js');
const { config, isValidId } = require('../utils/config');

module.exports = {
  name: Events.GuildMemberRemove,
  async execute(member) {
    if (!isValidId(config.leaveChannelId)) return;

    const channel = await member.guild.channels.fetch(config.leaveChannelId).catch(() => null);
    if (!channel || !channel.isTextBased()) return;

    const joinedUnix = member.joinedTimestamp ? Math.floor(member.joinedTimestamp / 1000) : null;
    const embed = new EmbedBuilder()
      .setTitle('Member Left')
      .setColor(0xed4245)
      .setThumbnail(member.user.displayAvatarURL({ size: 256 }))
      .setDescription(`**${member.user.tag}** (<@${member.id}>) has left the server.`)
      .addFields(
        { name: 'Joined', value: joinedUnix ? `<t:${joinedUnix}:R>` : 'Unknown', inline: true },
        { name: 'Member Count', value: `${member.guild.memberCount}`, inline: true }
      )
      .setFooter({ text: `User ID: ${member.id}` })
      .setTimestamp();

    await channel.send({ embeds: [embed] }).catch((err) => {
      console.error('[LEAVE] Failed to send leave embed:', err);
    });
  },
};
