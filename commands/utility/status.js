const { MessageFlags, PermissionFlagsBits, SlashCommandBuilder } = require('discord.js');
const { reloadConfig } = require('../../utils/config');
const {
  clearManualOverride,
  refreshPresence,
  setManualOverride,
} = require('../../utils/presenceManager');

module.exports = {
  category: 'Utility',
  data: new SlashCommandBuilder()
    .setName('status')
    .setDescription('Manages or reloads the bot status live.')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .setDMPermission(false)
    .addSubcommand((sub) =>
      sub
        .setName('set')
        .setDescription('Sets a live custom bot status override.')
        .addStringOption((opt) =>
          opt
            .setName('type')
            .setDescription('Activity type')
            .setRequired(true)
            .addChoices(
              { name: 'Playing', value: 'Playing' },
              { name: 'Watching', value: 'Watching' },
              { name: 'Listening', value: 'Listening' },
              { name: 'Competing', value: 'Competing' },
              { name: 'Streaming', value: 'Streaming' },
              { name: 'Custom', value: 'Custom' }
            )
        )
        .addStringOption((opt) =>
          opt
            .setName('text')
            .setDescription('Status text (supports {members}, {servers}, {ping}, etc.)')
            .setRequired(true)
        )
        .addStringOption((opt) =>
          opt
            .setName('online_status')
            .setDescription('Online indicator dot')
            .setRequired(false)
            .addChoices(
              { name: 'Online', value: 'online' },
              { name: 'Idle', value: 'idle' },
              { name: 'Do Not Disturb', value: 'dnd' },
              { name: 'Invisible', value: 'invisible' }
            )
        )
        .addStringOption((opt) =>
          opt.setName('url').setDescription('Twitch/YouTube URL (Streaming only)').setRequired(false)
        )
    )
    .addSubcommand((sub) =>
      sub.setName('reload').setDescription('Reloads config.json and refreshes status rotation.')
    )
    .addSubcommand((sub) =>
      sub.setName('reset').setDescription('Clears manual override and returns to config rotation.')
    ),
  async execute(interaction) {
    if (!interaction.memberPermissions.has(PermissionFlagsBits.Administrator)) {
      return interaction.reply({ content: 'Administrators only.', flags: MessageFlags.Ephemeral });
    }

    const sub = interaction.options.getSubcommand();
    if (sub === 'reload') {
      reloadConfig();
      refreshPresence(interaction.client);
      return interaction.reply({
        content: 'Reloaded `config.json` and refreshed bot status settings.',
        flags: MessageFlags.Ephemeral,
      });
    }

    if (sub === 'reset') {
      clearManualOverride(interaction.client);
      return interaction.reply({
        content: 'Returned to `config.json` status rotation.',
        flags: MessageFlags.Ephemeral,
      });
    }

    const type = interaction.options.getString('type');
    const text = interaction.options.getString('text');
    const status = interaction.options.getString('online_status') || undefined;
    const url = interaction.options.getString('url') || undefined;

    setManualOverride(interaction.client, { type, text, status, url });
    await interaction.reply({
      content: `Status updated to **${type}**: \`${text}\`.`,
      flags: MessageFlags.Ephemeral,
    });
  },
};