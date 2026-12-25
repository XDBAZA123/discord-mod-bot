const { Events } = require('discord.js');
const { getQueue } = require('../utils/musicManager');
const { config } = require('../utils/config');

module.exports = {
  name: Events.VoiceStateUpdate,
  execute(oldState, newState) {
    const guild = oldState.guild || newState.guild;
    const queue = getQueue(guild.id);
    if (!queue) return;

    // If the bot itself was kicked/disconnected manually
    if (oldState.id === guild.client.user.id && oldState.channelId && !newState.channelId) {
      queue.destroy();
      return;
    }

    const botChannel = guild.members.me?.voice?.channel;
    if (!botChannel) return;

    const humanCount = botChannel.members.filter((m) => !m.user.bot).size;

    if (humanCount === 0 && !queue.emptyTimer && config.music.leaveOnEmptySeconds > 0) {
      queue.emptyTimer = setTimeout(() => {
        const currentChannel = guild.members.me?.voice?.channel;
        if (!currentChannel || currentChannel.members.filter((m) => !m.user.bot).size === 0) {
          queue.textChannel
            ?.send('👋 Everyone left the voice channel — disconnecting to save resources.')
            .catch(() => {});
          queue.destroy();
        }
      }, config.music.leaveOnEmptySeconds * 1000);
    } else if (humanCount > 0 && queue.emptyTimer) {
      clearTimeout(queue.emptyTimer);
      queue.emptyTimer = null;
    }
  },
};