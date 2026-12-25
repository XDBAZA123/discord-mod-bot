const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { checkVoiceControl, getQueue } = require('../../utils/musicManager');

module.exports = {
  category: 'Music',
  data: new SlashCommandBuilder().setName('pause').setDescription('Pause the current song.').setDMPermission(false),
  async execute(interaction) {
    const queue = getQueue(interaction.guild.id);
    if (!queue?.current) return interaction.reply({ content: 'Nothing is playing.', flags: MessageFlags.Ephemeral });
    const err = checkVoiceControl(interaction, queue);
    if (err) return interaction.reply({ content: err, flags: MessageFlags.Ephemeral });
    if (!queue.pause()) return interaction.reply({ content: 'Already paused.', flags: MessageFlags.Ephemeral });
    await queue.refreshNowPlayingMessage();
    return interaction.reply('⏸️ Paused.');
  },
};