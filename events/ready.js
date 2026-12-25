const { Events } = require('discord.js');
const { startPresence } = require('../utils/presenceManager');

module.exports = {
  name: Events.ClientReady,
  once: true,
  async execute(client) {
    console.log(`[READY] Logged in as ${client.user.tag} (${client.user.id})`);

    startPresence(client);

    if (client.lavalink) {
      try {
        await client.lavalink.init({
          id: client.user.id,
          username: client.user.username,
        });
        console.log('[LAVALINK] Manager initialized.');
      } catch (error) {
        console.error('[LAVALINK] Failed to initialize manager:', error);
      }
    }
  },
};