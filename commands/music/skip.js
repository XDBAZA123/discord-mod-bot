const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { checkVoiceControl, getQueue } = require('../../utils/musicManager');

module.exports = {
  category: 'Music',
  data: new SlashCommandBuilder()
    .setName('skip')
    .setDescription('Skip to the next or specific song.')
    .setDMPermission(false)
    .addIntegerOption((opt) =>
      opt.setName('to').setDescription('Queue position to jump to').setMinValue(1).setRequired(false)
    ),
  async execute(interaction) {
    const queue = getQueue(interaction.guild.id);
    if (!queue?.current) return interaction.reply({ content: 'Nothing is playing.', flags: MessageFlags.Ephemeral });
    const err = checkVoiceControl(interaction, queue);
    if (err) return interaction.reply({ content: err, flags: MessageFlags.Ephemeral });

    const to = interaction.options.getInteger('to') ?? 1;
    if (to > 1 && to > queue.tracks.length) {
      return interaction.reply({ content: `Queue only has **${queue.tracks.length}** upcoming track(s).`, flags: MessageFlags.Ephemeral });
    }
    queue.skip(to);
    return interaction.reply(to > 1 ? `⏭️ Skipped to track **#${to}**.` : '⏭️ Skipped.');
  },
};