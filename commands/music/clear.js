const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { checkVoiceControl, getQueue } = require('../../utils/musicManager');

module.exports = {
  category: 'Music',
  data: new SlashCommandBuilder().setName('clear').setDescription('Clear upcoming queued songs.').setDMPermission(false),
  async execute(interaction) {
    const queue = getQueue(interaction.guild.id);
    if (!queue?.tracks.length) return interaction.reply({ content: 'Queue is already empty.', flags: MessageFlags.Ephemeral });
    const err = checkVoiceControl(interaction, queue, true);
    if (err) return interaction.reply({ content: err, flags: MessageFlags.Ephemeral });

    const count = queue.tracks.length;
    queue.tracks = [];
    await queue.refreshNowPlayingMessage();
    return interaction.reply(`🧹 Cleared **${count}** upcoming track(s).`);
  },
};