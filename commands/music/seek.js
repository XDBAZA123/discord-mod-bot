const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { checkVoiceControl, formatDuration, getQueue, parseSeekTime } = require('../../utils/musicManager');

module.exports = {
  category: 'Music',
  data: new SlashCommandBuilder()
    .setName('seek')
    .setDescription('Jump to a timestamp in the song.')
    .setDMPermission(false)
    .addStringOption((opt) =>
      opt.setName('time').setDescription('Timestamp like 1:30 or 90').setRequired(true)
    ),
  async execute(interaction) {
    const queue = getQueue(interaction.guild.id);
    if (!queue?.current) return interaction.reply({ content: 'Nothing is playing.', flags: MessageFlags.Ephemeral });
    const err = checkVoiceControl(interaction, queue, true);
    if (err) return interaction.reply({ content: err, flags: MessageFlags.Ephemeral });
    if (queue.current.isLive) return interaction.reply({ content: 'Cannot seek in a live stream.', flags: MessageFlags.Ephemeral });

    const seconds = parseSeekTime(interaction.options.getString('time'));
    if (seconds === null || (queue.current.duration && seconds >= queue.current.duration)) {
      return interaction.reply({
        content: `Invalid timestamp. Track length is \`${formatDuration(queue.current.duration)}\`.`,
        flags: MessageFlags.Ephemeral,
      });
    }

    await interaction.deferReply();
    await queue.seek(seconds);
    await queue.refreshNowPlayingMessage();
    return interaction.editReply(`⏩ Jumped to **${formatDuration(seconds)}**.`);
  },
};