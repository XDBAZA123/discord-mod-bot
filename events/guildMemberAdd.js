const { EmbedBuilder, Events } = require('discord.js');
const { config, isValidId } = require('../utils/config');

module.exports = {
  name: Events.GuildMemberAdd,
  async execute(member) {
    // Auto-assign unverified role if configured
    if (isValidId(config.unverifiedRoleId)) {
      const role = member.guild.roles.cache.get(config.unverifiedRoleId);
      const botMember = member.guild.members.me;
      if (role && botMember && role.position < botMember.roles.highest.position) {
        await member.roles.add(role, 'Auto-assigned on join prior to verification').catch((err) => {
          console.error('[WELCOME] Failed to assign unverified role:', err);
        });
      }
    }

    // Send welcome embed if channel configured
    if (!isValidId(config.welcomeChannelId)) return;

    const channel = await member.guild.channels.fetch(config.welcomeChannelId).catch(() => null);
    if (!channel || !channel.isTextBased()) return;

    const createdUnix = Math.floor(member.user.createdTimestamp / 1000);
    const embed = new EmbedBuilder()
      .setTitle('Member Joined')
      .setColor(0x57f287)
      .setThumbnail(member.user.displayAvatarURL({ size: 256 }))
      .setDescription(
        `Welcome to **${member.guild.name}**, ${member}!\n` +
          (isValidId(config.verificationChannelId)
            ? `Please head over to <#${config.verificationChannelId}> to complete verification.`
            : 'Please complete verification to gain access to the server.')
      )
      .addFields(
        { name: 'Account Created', value: `<t:${createdUnix}:R>`, inline: true },
        { name: 'Member Count', value: `${member.guild.memberCount}`, inline: true }
      )
      .setFooter({ text: `User ID: ${member.id}` })
      .setTimestamp();

    await channel.send({ embeds: [embed] }).catch((err) => {
      console.error('[WELCOME] Failed to send welcome embed:', err);
    });
  },
};
