const { EmbedBuilder, MessageFlags, SlashCommandBuilder } = require('discord.js');

module.exports = {
  category: 'Utility',
  data: new SlashCommandBuilder()
    .setName('help')
    .setDescription('Lists all available bot commands.'),
  async execute(interaction) {
    const categories = new Map();

    for (const command of interaction.client.commands.values()) {
      const cat = command.category || 'General';
      if (!categories.has(cat)) categories.set(cat, []);
      categories.get(cat).push(`\`/${command.data.name}\` — ${command.data.description}`);
    }

    const embed = new EmbedBuilder()
      .setTitle('Available Commands')
      .setColor(0x5865f2)
      .setTimestamp();

    for (const [category, lines] of [...categories.entries()].sort()) {
      embed.addFields({
        name: category,
        value: lines.sort().join('\n').slice(0, 1024),
        inline: false,
      });
    }

    await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
  },
};
