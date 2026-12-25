const { MessageFlags } = require('discord.js');
const { getQueue, checkVoiceControl, buildQueueEmbed } = require('../utils/musicManager');

async function handleMusicButton(interaction) {
  const queue = getQueue(interaction.guild.id);
  const { customId } = interaction;

  if (!queue || !queue.current) {
    return interaction.reply({
      content: 'Nothing is playing right now.',
      flags: MessageFlags.Ephemeral,
    });
  }

  // Queue button is view-only (anyone can peek)
  if (customId === 'music_queue') {
    return interaction.reply({
      embeds: [buildQueueEmbed(queue, 1)],
      flags: MessageFlags.Ephemeral,
    });
  }

  const requireDJ = ['music_stop', 'music_shuffle', 'music_voldown', 'music_volup', 'music_loop'].includes(customId);
  const error = checkVoiceControl(interaction, queue, requireDJ);
  if (error) {
    return interaction.reply({ content: error, flags: MessageFlags.Ephemeral });
  }

  switch (customId) {
    case 'music_pause': {
      const paused = queue.togglePause();
      await queue.refreshNowPlayingMessage();
      return interaction.reply({
        content: paused ? '⏸️ Paused playback.' : '▶️ Resumed playback.',
        flags: MessageFlags.Ephemeral,
      });
    }
    case 'music_skip': {
      queue.skip(1);
      return interaction.reply({ content: '⏭️ Skipped to the next track.', flags: MessageFlags.Ephemeral });
    }
    case 'music_prev': {
      const result = await queue.playPrevious();
      return interaction.reply({
        content: result?.restarted ? '⏮️ Restarted the current track.' : '⏮️ Playing previous track.',
        flags: MessageFlags.Ephemeral,
      });
    }
    case 'music_stop': {
      queue.destroy();
      return interaction.reply({ content: '⏹️ Stopped playback, cleared queue, and left voice.' });
    }
    case 'music_shuffle': {
      if (queue.tracks.length < 2) {
        return interaction.reply({ content: 'Need at least 2 tracks in queue to shuffle.', flags: MessageFlags.Ephemeral });
      }
      queue.shuffle();
      await queue.refreshNowPlayingMessage();
      return interaction.reply({ content: '🔀 Shuffled the upcoming queue.', flags: MessageFlags.Ephemeral });
    }
    case 'music_voldown': {
      const vol = queue.setVolume(queue.volume - 10);
      await queue.refreshNowPlayingMessage();
      return interaction.reply({ content: `🔉 Volume set to **${vol}%**.`, flags: MessageFlags.Ephemeral });
    }
    case 'music_volup': {
      const vol = queue.setVolume(queue.volume + 10);
      await queue.refreshNowPlayingMessage();
      return interaction.reply({ content: `🔊 Volume set to **${vol}%**.`, flags: MessageFlags.Ephemeral });
    }
    case 'music_loop': {
      const mode = queue.cycleLoop();
      await queue.refreshNowPlayingMessage();
      return interaction.reply({ content: `🔁 Loop mode: **${mode}**.`, flags: MessageFlags.Ephemeral });
    }
    default:
      return interaction.reply({ content: 'Unknown music control.', flags: MessageFlags.Ephemeral });
  }
}

module.exports = { handleMusicButton };