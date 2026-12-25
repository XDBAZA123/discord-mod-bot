const { Events, MessageFlags } = require('discord.js');
const {
  handleVerifyButton,
  handleVerifyModalSubmit,
  handleVerifyAccept,
  handleVerifyDeny,
} = require('../handlers/verificationHandler');
const { handleMusicButton } = require('../handlers/musicButtonHandler');

module.exports = {
  name: Events.InteractionCreate,
  async execute(interaction) {
    try {
      // 1. Slash Commands
      if (interaction.isChatInputCommand()) {
        const command = interaction.client.commands.get(interaction.commandName);
        if (!command) {
          return interaction.reply({
            content: 'That command is no longer available.',
            flags: MessageFlags.Ephemeral,
          });
        }
        await command.execute(interaction);
        return;
      }

      // 2. Buttons
      if (interaction.isButton()) {
        if (!interaction.inGuild()) return;

        const { customId } = interaction;
        if (customId === 'verify_start') {
          await handleVerifyButton(interaction);
        } else if (customId.startsWith('verify_accept_')) {
          await handleVerifyAccept(interaction, customId.replace('verify_accept_', ''));
        } else if (customId.startsWith('verify_deny_')) {
          await handleVerifyDeny(interaction, customId.replace('verify_deny_', ''));
        } else if (customId.startsWith('music_')) {
          await handleMusicButton(interaction);
        }
        return;
      }

      // 3. Modals
      if (interaction.isModalSubmit()) {
        if (interaction.customId === 'verify_modal') {
          await handleVerifyModalSubmit(interaction);
        }
      }
    } catch (error) {
      console.error('[INTERACTION ERROR]', error);
      const replyPayload = {
        content: 'An unexpected error occurred while processing that action.',
        flags: MessageFlags.Ephemeral,
      };
      if (interaction.replied || interaction.deferred) {
        await interaction.followUp(replyPayload).catch(() => {});
      } else {
        await interaction.reply(replyPayload).catch(() => {});
      }
    }
  },
};