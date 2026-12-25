const { SlashCommandBuilder } = require('discord.js');

module.exports = {
  category: 'Utility',
  data: new SlashCommandBuilder()
    .setName('ping')
    .setDescription('Checks the bot’s latency and WebSocket ping.'),
  async execute(interaction) {
    const sent = await interaction.reply({ content: 'Pinging...', fetchReply: true });
    const roundtrip = sent.createdTimestamp - interaction.createdTimestamp;
    const wsPing = Math.round(interaction.client.ws.ping);

    await interaction.editReply(`Pong! Roundtrip: **${roundtrip}ms** | WebSocket: **${wsPing}ms**`);
  },
};
