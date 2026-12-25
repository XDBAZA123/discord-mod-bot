const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { checkVoiceControl, getQueue } = require('../../utils/musicManager');

module.exports = {
  category: 'Music',
  data: new SlashCommandBuilder()
    .setName('remove')
    .setDescription('Remove a song from the queue.')
    .setDMPermission(false)
    .addIntegerOption((opt) =>
      opt.setName('position').setDescription('Track position in /queue').setMinValue(1).setRequired(true)
    ),
  async execute(interaction) {
    const queue = getQueue(interaction.guild.id);
    if (!queue?.tracks.length) return interaction.reply({ content: 'Queue is empty.', flags: MessageFlags.Ephemeral });
    const err = checkVoiceControl(interaction, queue, true);
    if (err) return interaction.reply({ content: err, flags: MessageFlags.Ephemeral });

    const pos = interaction.options.getInteger('position');
    if (pos > queue.tracks.length) {
      return interaction.reply({ content: `Invalid position (1–${queue.tracks.length}).`, flags: MessageFlags.Ephemeral });
    }

    const [removed] = queue.tracks.splice(pos - 1, 1);
    await queue.refreshNowPlayingMessage();
    return interaction.reply(`🗑️ Removed **${removed.title}** from position #${pos}.`);
  },
};