const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { checkVoiceControl, getQueue } = require('../../utils/musicManager');

module.exports = {
  category: 'Music',
  data: new SlashCommandBuilder().setName('leave').setDescription('Leave the voice channel.').setDMPermission(false),
  async execute(interaction) {
    const queue = getQueue(interaction.guild.id);
    if (!queue) return interaction.reply({ content: 'I am not in a voice channel.', flags: MessageFlags.Ephemeral });
    const err = checkVoiceControl(interaction, queue, true);
    if (err) return interaction.reply({ content: err, flags: MessageFlags.Ephemeral });
    queue.destroy();
    return interaction.reply('👋 Left the voice channel.');
  },
};