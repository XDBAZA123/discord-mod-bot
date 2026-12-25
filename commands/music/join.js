const { MessageFlags, PermissionFlagsBits, SlashCommandBuilder } = require('discord.js');
const { getOrCreateQueue } = require('../../utils/musicManager');

module.exports = {
  category: 'Music',
  data: new SlashCommandBuilder().setName('join').setDescription('Join your voice channel.').setDMPermission(false),
  async execute(interaction) {
    const vc = interaction.member.voice?.channel;
    if (!vc) return interaction.reply({ content: 'Join a voice channel first.', flags: MessageFlags.Ephemeral });

    const perms = vc.permissionsFor(interaction.guild.members.me);
    if (!perms?.has([PermissionFlagsBits.Connect, PermissionFlagsBits.Speak])) {
      return interaction.reply({ content: 'Missing **Connect** or **Speak** permission.', flags: MessageFlags.Ephemeral });
    }

    const queue = getOrCreateQueue(interaction.guild, interaction.channel);
    await queue.connect(vc);
    return interaction.reply(`Joined ${vc}.`);
  },
};