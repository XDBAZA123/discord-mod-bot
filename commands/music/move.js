const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { checkVoiceControl, getQueue } = require('../../utils/musicManager');

module.exports = {
  category: 'Music',
  data: new SlashCommandBuilder()
    .setName('move')
    .setDescription('Move a queued song position.')
    .setDMPermission(false)
    .addIntegerOption((opt) => opt.setName('from').setDescription('Current position').setMinValue(1).setRequired(true))
    .addIntegerOption((opt) => opt.setName('to').setDescription('New position').setMinValue(1).setRequired(true)),
  async execute(interaction) {
    const queue = getQueue(interaction.guild.id);
    if (!queue || queue.tracks.length < 2) {
      return interaction.reply({ content: 'Need at least 2 tracks in queue.', flags: MessageFlags.Ephemeral });
    }
    const err = checkVoiceControl(interaction, queue, true);
    if (err) return interaction.reply({ content: err, flags: MessageFlags.Ephemeral });

    const from = interaction.options.getInteger('from');
    const to = interaction.options.getInteger('to');
    if (from > queue.tracks.length || to > queue.tracks.length) {
      return interaction.reply({ content: `Positions must be between 1 and ${queue.tracks.length}.`, flags: MessageFlags.Ephemeral });
    }

    const [item] = queue.tracks.splice(from - 1, 1);
    queue.tracks.splice(to - 1, 0, item);
    return interaction.reply(`↕️ Moved **${item.title}** from #${from} to #${to}.`);
  },
};