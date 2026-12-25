const { EmbedBuilder, SlashCommandBuilder } = require('discord.js');

module.exports = {
  category: 'Utility',
  data: new SlashCommandBuilder()
    .setName('avatar')
    .setDescription('Shows a user’s profile picture in full size.')
    .addUserOption((opt) => opt.setName('user').setDescription('User whose avatar to view').setRequired(false)),
  async execute(interaction) {
    const targetUser = interaction.options.getUser('user') || interaction.user;
    const url = targetUser.displayAvatarURL({ size: 1024 });

    const embed = new EmbedBuilder()
      .setTitle(`${targetUser.tag}'s Avatar`)
      .setColor(0x5865f2)
      .setImage(url)
      .setDescription(`[Open full resolution](${url})`);

    await interaction.reply({ embeds: [embed] });
  },
};
