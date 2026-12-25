const { EmbedBuilder, MessageFlags, PermissionFlagsBits, SlashCommandBuilder } = require('discord.js');
const { formatDuration, getOrCreateQueue, resolveTracks } = require('../../utils/musicManager');
const { config } = require('../../utils/config');

module.exports = {
  category: 'Music',
  data: new SlashCommandBuilder()
    .setName('play')
    .setDescription('Play a song or playlist.')
    .setDMPermission(false)
    .addStringOption((opt) =>
      opt.setName('query').setDescription('Song name, YouTube/SoundCloud URL, or Spotify track').setRequired(true)
    ),
  async execute(interaction) {
    const voiceChannel = interaction.member.voice?.channel;
    if (!voiceChannel) {
      return interaction.reply({ content: 'Join a voice channel first.', flags: MessageFlags.Ephemeral });
    }

    const botVCId = interaction.guild.members.me?.voice?.channelId;
    if (botVCId && botVCId !== voiceChannel.id) {
      return interaction.reply({ content: `I am currently in <#${botVCId}>.`, flags: MessageFlags.Ephemeral });
    }

    const perms = voiceChannel.permissionsFor(interaction.guild.members.me);
    if (!perms?.has([PermissionFlagsBits.Connect, PermissionFlagsBits.Speak])) {
      return interaction.reply({
        content: 'I need **Connect** and **Speak** permissions in that voice channel.',
        flags: MessageFlags.Ephemeral,
      });
    }

    await interaction.deferReply();

    try {
      const query = interaction.options.getString('query');
      const { playlistTitle, tracks } = await resolveTracks(query, interaction.user);

      const queue = getOrCreateQueue(interaction.guild, interaction.channel);
      await queue.connect(voiceChannel);

      const spaceLeft = config.music.maxQueueSize - queue.tracks.length;
      if (queue.current && spaceLeft <= 0) {
        return interaction.editReply(`Queue is full (max **${config.music.maxQueueSize}** tracks).`);
      }

      const toAdd = queue.current ? tracks.slice(0, spaceLeft) : tracks.slice(0, spaceLeft + 1);
      const startedPlaying = !queue.current;

      if (startedPlaying) {
        const first = toAdd.shift();
        queue.tracks.push(...toAdd);
        await queue.playTrack(first);

        if (playlistTitle) {
          return interaction.editReply(`🎶 Started **${playlistTitle}** — queued **${toAdd.length + 1}** track(s).`);
        }
        return interaction.editReply(`🎵 Now playing **${first.title}** (\`${first.isLive ? 'LIVE' : formatDuration(first.duration)}\`).`);
      }

      queue.tracks.push(...toAdd);
      if (playlistTitle) {
        await queue.refreshNowPlayingMessage();
        return interaction.editReply(`Added **${toAdd.length}** track(s) from **${playlistTitle}** to the queue.`);
      }

      const track = toAdd[0];
      await queue.refreshNowPlayingMessage();
      const embed = new EmbedBuilder()
        .setTitle('Added to Queue')
        .setDescription(`**[${track.title}](${track.url})**`)
        .setColor(0x57f287)
        .addFields(
          { name: 'Duration', value: track.isLive ? 'LIVE' : formatDuration(track.duration), inline: true },
          { name: 'Position', value: `#${queue.tracks.length}`, inline: true }
        );
      if (track.thumbnail) embed.setThumbnail(track.thumbnail);
      return interaction.editReply({ embeds: [embed] });
    } catch (error) {
      return interaction.editReply(`❌ Could not play that track: ${error.message}`);
    }
  },
};