require('dotenv').config();
const { Client, Collection, GatewayIntentBits, Partials } = require('discord.js');
const { LavalinkManager } = require('lavalink-client');
const loadCommands = require('./handlers/commandHandler');
const loadEvents = require('./handlers/eventHandler');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildVoiceStates,
  ],
  partials: [Partials.GuildMember, Partials.Channel],
});

client.commands = new Collection();

client.lavalink = new LavalinkManager({
  nodes: [
    {
      id: 'kerit-main',
      host: process.env.LAVALINK_HOST,
      port: Number(process.env.LAVALINK_PORT),
      authorization: process.env.LAVALINK_PASSWORD,
      secure: process.env.LAVALINK_SECURE === 'true',
    },
  ],
  sendToShard: (guildId, payload) =>
    client.guilds.cache.get(guildId)?.shard?.send(payload),
  autoSkip: true,
  client: {
    id: process.env.CLIENT_ID,
    username: 'MusicBot',
  },
  playerOptions: {
    defaultSearchPlatform: 'ytmsearch',
  },
});

// Required so Lavalink receives Discord voice server updates
client.on('raw', (data) => client.lavalink.sendRawData(data));

client.lavalink.nodeManager.on('connect', (node) => {
  console.log(`[LAVALINK] Connected to ${node.id}`);
});

client.lavalink.nodeManager.on('error', (node, error) => {
  console.error(`[LAVALINK] Error on ${node.id}:`, error);
});

loadCommands(client);
loadEvents(client);

client.login(process.env.TOKEN);