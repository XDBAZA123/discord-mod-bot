const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { checkVoiceControl, getQueue } = require('../../utils/musicManager');

module.exports = {
  category: 'Music',
  data: new SlashCommandBuilder()
    .setName('loop')
    .setDescription('Set loop mode (off/track/queue).')
    .setDMPermission(false)
    .addStringOption((opt) =>
      opt
        .setName('mode')
        .setDescription('Loop mode')
        .setRequired(true)
        .addChoices(
          { name: 'Off', value: 'off' },
          { name: 'Track', value: 'track' },
          { name: 'Queue', value: 'queue' }
        )
    ),
  async execute(interaction) {
    const queue = getQueue(interaction.guild.id);
    if (!queue?.current) return interaction.reply({ content: 'Nothing is playing.', flags: MessageFlags.Ephemeral });
    const err = checkVoiceControl(interaction, queue, true);
    if (err) return interaction.reply({ content: err, flags: MessageFlags.Ephemeral });

    queue.loopMode = interaction.options.getString('mode');
    await queue.refreshNowPlayingMessage();
    return interaction.reply(`🔁 Loop mode set to **${queue.loopMode}**.`);
  },
};