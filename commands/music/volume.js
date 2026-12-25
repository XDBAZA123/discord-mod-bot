const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { checkVoiceControl, getQueue } = require('../../utils/musicManager');
const { config } = require('../../utils/config');

module.exports = {
  category: 'Music',
  data: new SlashCommandBuilder()
    .setName('volume')
    .setDescription('View or change playback volume.')
    .setDMPermission(false)
    .addIntegerOption((opt) =>
      opt.setName('level').setDescription('Volume percentage (0–200)').setMinValue(0).setMaxValue(200).setRequired(false)
    ),
  async execute(interaction) {
    const queue = getQueue(interaction.guild.id);
    if (!queue?.current) return interaction.reply({ content: 'Nothing is playing.', flags: MessageFlags.Ephemeral });

    const level = interaction.options.getInteger('level');
    if (level === null) {
      return interaction.reply(`🔊 Current volume: **${queue.volume}%** (max ${config.music.maxVolume}%).`);
    }

    const err = checkVoiceControl(interaction, queue, true);
    if (err) return interaction.reply({ content: err, flags: MessageFlags.Ephemeral });

    const applied = queue.setVolume(level);
    await queue.refreshNowPlayingMessage();
    return interaction.reply(`🔊 Volume set to **${applied}%**.`);
  },
};