const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { buildQueueEmbed, getQueue } = require('../../utils/musicManager');

module.exports = {
  category: 'Music',
  data: new SlashCommandBuilder()
    .setName('queue')
    .setDescription('View the upcoming song queue.')
    .setDMPermission(false)
    .addIntegerOption((opt) => opt.setName('page').setDescription('Page number').setMinValue(1).setRequired(false)),
  async execute(interaction) {
    const queue = getQueue(interaction.guild.id);
    if (!queue?.current && !queue?.tracks.length) {
      return interaction.reply({ content: 'The queue is empty.', flags: MessageFlags.Ephemeral });
    }
    const page = interaction.options.getInteger('page') ?? 1;
    return interaction.reply({ embeds: [buildQueueEmbed(queue, page)] });
  },
};