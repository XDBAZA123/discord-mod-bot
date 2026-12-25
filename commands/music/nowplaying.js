const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { getQueue } = require('../../utils/musicManager');

module.exports = {
  category: 'Music',
  data: new SlashCommandBuilder().setName('nowplaying').setDescription('Show current song & controls.').setDMPermission(false),
  async execute(interaction) {
    const queue = getQueue(interaction.guild.id);
    if (!queue?.current) return interaction.reply({ content: 'Nothing is playing.', flags: MessageFlags.Ephemeral });
    const msg = await interaction.reply({
      embeds: [queue.buildNowPlayingEmbed()],
      components: queue.buildControlRows(),
      fetchReply: true,
    });
    queue.nowPlayingMessage = msg;
  },
};