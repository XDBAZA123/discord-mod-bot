const { EmbedBuilder, MessageFlags, PermissionFlagsBits, SlashCommandBuilder } = require('discord.js');
const { getWarnings } = require('../../utils/warningsStore');

module.exports = {
  category: 'Moderation',
  data: new SlashCommandBuilder()
    .setName('warnings')
    .setDescription('Displays all warnings for a user.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .setDMPermission(false)
    .addUserOption((opt) => opt.setName('user').setDescription('User to inspect').setRequired(true)),
  async execute(interaction) {
    if (!interaction.memberPermissions.has(PermissionFlagsBits.ModerateMembers)) {
      return interaction.reply({ content: 'You need **Moderate Members** permission.', flags: MessageFlags.Ephemeral });
    }

    const targetUser = interaction.options.getUser('user');
    const warnings = getWarnings(interaction.guild.id, targetUser.id);

    if (warnings.length === 0) {
      return interaction.reply({
        content: `**${targetUser.tag}** has no warnings.`,
        flags: MessageFlags.Ephemeral,
      });
    }

    const recent = warnings.slice(-10).reverse();
    const lines = recent.map((w) => {
      const ts = Math.floor(w.timestamp / 1000);
      return `**\`${w.id}\`** • <t:${ts}:d> • By <@${w.moderatorId}>\n> ${w.reason.slice(0, 200)}`;
    });

    const embed = new EmbedBuilder()
      .setTitle(`Warnings for ${targetUser.tag}`)
      .setColor(0xf1c40f)
      .setThumbnail(targetUser.displayAvatarURL({ size: 128 }))
      .setDescription(lines.join('\n\n').slice(0, 4096))
      .setFooter({
        text:
          warnings.length > 10
            ? `Showing latest 10 of ${warnings.length} warnings`
            : `Total warnings: ${warnings.length}`,
      })
      .setTimestamp();

    await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
  },
};
