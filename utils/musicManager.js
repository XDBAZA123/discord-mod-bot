const { spawn } = require('child_process');
const {
  AudioPlayerStatus,
  NoSubscriberBehavior,
  StreamType,
  VoiceConnectionStatus,
  createAudioPlayer,
  createAudioResource,
  entersState,
  joinVoiceChannel,
} = require('@discordjs/voice');
const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  PermissionFlagsBits,
} = require('discord.js');
const { config, isValidId } = require('./config');
const { registerPlayerCountProvider, setNowPlayingStatus } = require('./presenceManager');

const ffmpegPath = require('ffmpeg-static') || 'ffmpeg';

const SPOTIFY_TRACK_RE = /^https?:\/\/open\.spotify\.com\/(?:intl-[a-z-]+\/)?track\/[A-Za-z0-9]+/i;
const SPOTIFY_UNSUPPORTED_RE = /^https?:\/\/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(playlist|album|episode|show)\//i;

const queues = new Map(); // guildId -> GuildQueue

registerPlayerCountProvider(() => {
  let count = 0;
  for (const q of queues.values()) {
    if (q.current) count++;
  }
  return count;
});

function formatDuration(seconds) {
  if (!seconds || !Number.isFinite(seconds) || seconds <= 0) return '0:00';
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function parseSeekTime(input) {
  const clean = String(input || '').trim();
  if (/^\d+$/.test(clean)) return Number(clean);

  const parts = clean.split(':').map((p) => Number(p));
  if (parts.some((n) => !Number.isInteger(n) || n < 0)) return null;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return null;
}

function buildProgressBar(elapsedMs, durationSec, isLive, length = 14) {
  if (isLive || !durationSec) return '🔴 LIVE STREAM';
  const totalMs = durationSec * 1000;
  const ratio = Math.min(1, Math.max(0, elapsedMs / totalMs));
  const pos = Math.round(ratio * length);
  const bar = '▬'.repeat(pos) + '🔘' + '▬'.repeat(Math.max(0, length - pos));
  return `${bar}\n\`${formatDuration(elapsedMs / 1000)} / ${formatDuration(durationSec)}\``;
}

function runYtDlpJson(args, timeoutMs = 25000) {
  return new Promise((resolve, reject) => {
    const proc = spawn(config.music.ytdlpPath, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    let settled = false;

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        proc.kill('SIGKILL');
        reject(new Error('Search timed out while contacting yt-dlp.'));
      }
    }, timeoutMs);

    proc.stdout.on('data', (chunk) => {
      stdout += chunk.toString();
    });
    proc.stderr.on('data', (chunk) => {
      if (stderr.length < 2000) stderr += chunk.toString();
    });

    proc.on('error', (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (err.code === 'ENOENT') {
        reject(new Error(`\`${config.music.ytdlpPath}\` was not found. Install yt-dlp or set music.ytdlpPath in config.json.`));
      } else {
        reject(err);
      }
    });

    proc.on('close', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (code !== 0 || !stdout.trim()) {
        reject(new Error(stderr.trim() || `yt-dlp exited with code ${code}`));
        return;
      }
      try {
        resolve(JSON.parse(stdout));
      } catch {
        reject(new Error('Failed to parse yt-dlp metadata response.'));
      }
    });
  });
}

async function resolveSpotifyTrackQuery(url) {
  const res = await fetch(`https://open.spotify.com/oembed?url=${encodeURIComponent(url)}`);
  if (!res.ok) throw new Error('Could not fetch that Spotify track metadata.');
  const data = await res.json();
  if (!data?.title) throw new Error('Spotify track title was empty.');
  return data.author_name ? `${data.title} ${data.author_name}` : data.title;
}

async function resolveTracks(rawQuery, requestedBy) {
  let query = rawQuery.trim();

  if (SPOTIFY_UNSUPPORTED_RE.test(query)) {
    throw new Error('Only single Spotify track links are supported without Spotify API keys. Try a YouTube link or playlist instead.');
  }
  if (SPOTIFY_TRACK_RE.test(query)) {
    query = await resolveSpotifyTrackQuery(query);
  }

  const isUrl = /^https?:\/\//i.test(query);
  const isPlaylistUrl =
    isUrl && (query.includes('/playlist?') || (query.includes('list=') && !query.includes('v=')));

  if (isPlaylistUrl) {
    const info = await runYtDlpJson([
      '--flat-playlist',
      '--dump-single-json',
      '--no-warnings',
      '--',
      query,
    ]);
    const entries = (info.entries || []).slice(0, config.music.maxQueueSize);
    if (entries.length === 0) throw new Error('No playable tracks found in that playlist.');

    return {
      playlistTitle: info.title || 'Playlist',
      tracks: entries
        .filter((e) => e && (e.url || e.id))
        .map((e) => ({
          title: e.title || 'Unknown Title',
          url: e.url?.startsWith('http') ? e.url : `https://www.youtube.com/watch?v=${e.id}`,
          duration: e.duration || 0,
          isLive: Boolean(e.is_live),
          thumbnail: e.thumbnails?.[e.thumbnails.length - 1]?.url || null,
          author: e.uploader || e.channel || 'Unknown',
          requestedBy,
        })),
    };
  }

  const target = isUrl ? query : `ytsearch1:${query}`;
  const info = await runYtDlpJson([
    '--no-playlist',
    '--dump-single-json',
    '--no-warnings',
    '--',
    target,
  ]);

  const item = info.entries ? info.entries[0] : info;
  if (!item) throw new Error('No results found for that query.');

  return {
    playlistTitle: null,
    tracks: [
      {
        title: item.title || 'Unknown Title',
        url: item.webpage_url || item.original_url || query,
        duration: item.duration || 0,
        isLive: Boolean(item.is_live),
        thumbnail: item.thumbnail || null,
        author: item.uploader || item.channel || 'Unknown',
        requestedBy,
      },
    ],
  };
}

function updatePresenceFromQueues(client) {
  let latestTrack = null;
  for (const q of queues.values()) {
    if (q.current) {
      latestTrack = q.current.title;
      break;
    }
  }
  setNowPlayingStatus(client, latestTrack);
}

class GuildQueue {
  constructor(guild, textChannel) {
    this.client = guild.client;
    this.guild = guild;
    this.guildId = guild.id;
    this.textChannel = textChannel;
    this.connection = null;
    this.player = createAudioPlayer({
      behaviors: { noSubscriber: NoSubscriberBehavior.Pause },
    });

    this.tracks = [];
    this.history = [];
    this.current = null;
    this.resource = null;
    this.volume = config.music.defaultVolume;
    this.loopMode = 'off'; // 'off' | 'track' | 'queue'
    this.isPaused = false;

    this.seekOffsetMs = 0;
    this.playStartedAt = 0;
    this.pausedAt = null;
    this.awaitingStart = false;

    this.ytdlpProc = null;
    this.ffmpegProc = null;
    this.nowPlayingMessage = null;
    this.idleTimer = null;
    this.emptyTimer = null;
    this.manualStop = false;
    this.isSeeking = false;

    this._bindPlayerEvents();
  }

  _bindPlayerEvents() {
    this.player.on(AudioPlayerStatus.Playing, () => {
      if (this.awaitingStart) {
        this.playStartedAt = Date.now();
        this.awaitingStart = false;
      }
      this.isPaused = false;
      this.pausedAt = null;
    });

    this.player.on(AudioPlayerStatus.Idle, () => {
      if (this.manualStop) {
        this.manualStop = false;
        return;
      }
      if (this.isSeeking) {
        this.isSeeking = false;
        return;
      }
      this._handleTrackFinish();
    });

    this.player.on('error', (error) => {
      console.error(`[MUSIC] Player error in ${this.guildId}:`, error);
      this.textChannel?.send(`⚠️ Playback error: ${error.message}`).catch(() => {});
      this._handleTrackFinish();
    });
  }

  async connect(voiceChannel) {
    if (this.connection && this.connection.state.status !== VoiceConnectionStatus.Destroyed) {
      if (this.connection.joinConfig.channelId === voiceChannel.id) return this.connection;
      this.connection.destroy();
    }

    const connection = joinVoiceChannel({
      channelId: voiceChannel.id,
      guildId: this.guild.id,
      adapterCreator: this.guild.voiceAdapterCreator,
      selfDeaf: config.music.selfDeaf,
    });

    connection.subscribe(this.player);

    connection.on(VoiceConnectionStatus.Disconnected, async () => {
      try {
        await Promise.race([
          entersState(connection, VoiceConnectionStatus.Signalling, 5_000),
          entersState(connection, VoiceConnectionStatus.Connecting, 5_000),
        ]);
      } catch {
        this.destroy();
      }
    });

    connection.on(VoiceConnectionStatus.Destroyed, () => {
      this._killProcesses();
      queues.delete(this.guildId);
      updatePresenceFromQueues(this.client);
    });

    this.connection = connection;
    await entersState(connection, VoiceConnectionStatus.Ready, 15_000);
    return connection;
  }

  _killProcesses() {
    if (this.ytdlpProc) {
      try {
        this.ytdlpProc.stdout?.unpipe();
        this.ytdlpProc.kill('SIGKILL');
      } catch {}
      this.ytdlpProc = null;
    }
    if (this.ffmpegProc) {
      try {
        this.ffmpegProc.kill('SIGKILL');
      } catch {}
      this.ffmpegProc = null;
    }
  }

  clearTimers() {
    if (this.idleTimer) {
      clearTimeout(this.idleTimer);
      this.idleTimer = null;
    }
    if (this.emptyTimer) {
      clearTimeout(this.emptyTimer);
      this.emptyTimer = null;
    }
  }

  getElapsedMs() {
    if (!this.current) return 0;
    const now = this.isPaused && this.pausedAt ? this.pausedAt : Date.now();
    return Math.max(0, this.seekOffsetMs + (this.playStartedAt ? now - this.playStartedAt : 0));
  }

  async playTrack(track, seekSeconds = 0) {
    this.clearTimers();
    this._killProcesses();

    this.current = track;
    this.seekOffsetMs = seekSeconds * 1000;
    this.playStartedAt = Date.now();
    this.pausedAt = null;
    this.isPaused = false;
    this.awaitingStart = true;

    const ytdlp = spawn(
      config.music.ytdlpPath,
      ['-f', 'bestaudio/best', '--no-playlist', '--no-warnings', '-o', '-', '--', track.url],
      { stdio: ['ignore', 'pipe', 'pipe'] }
    );

    const ffmpegArgs = ['-loglevel', 'error', '-i', 'pipe:0'];
    if (seekSeconds > 0) ffmpegArgs.push('-ss', String(Math.floor(seekSeconds)));
    ffmpegArgs.push('-analyzeduration', '0', '-f', 's16le', '-ar', '48000', '-ac', '2', 'pipe:1');

    const ffmpeg = spawn(ffmpegPath, ffmpegArgs, { stdio: ['pipe', 'pipe', 'pipe'] });

    this.ytdlpProc = ytdlp;
    this.ffmpegProc = ffmpeg;

    // Prevent unhandled stream errors during skips/stops
    ytdlp.stdout.on('error', () => {});
    ffmpeg.stdin.on('error', () => {});
    ffmpeg.stdout.on('error', () => {});

    let ytdlpErr = '';
    ytdlp.stderr.on('data', (d) => {
      if (ytdlpErr.length < 1000) ytdlpErr += d.toString();
    });
    ffmpeg.stderr.on('data', () => {});

    ytdlp.on('error', (err) => {
      console.error('[MUSIC] yt-dlp spawn error:', err.message);
      try { ffmpeg.stdin.end(); } catch {}
    });

    ytdlp.on('close', (code) => {
      if (this.ytdlpProc === ytdlp && code !== 0 && code !== null) {
        console.warn(`[MUSIC] yt-dlp exited (${code}): ${ytdlpErr.trim()}`);
      }
      try { ffmpeg.stdin.end(); } catch {}
    });

    ytdlp.stdout.pipe(ffmpeg.stdin);

    const resource = createAudioResource(ffmpeg.stdout, {
      inputType: StreamType.Raw,
      inlineVolume: true,
    });
    resource.volume?.setVolume(Math.max(0, Math.min(this.volume, config.music.maxVolume)) / 100);
    this.resource = resource;
    this.player.play(resource);

    updatePresenceFromQueues(this.client);

    if (seekSeconds === 0) {
      await this.sendNowPlayingMessage();
    }
  }

  _handleTrackFinish() {
    this._killProcesses();

    const finished = this.current;
    if (finished) {
      if (this.loopMode === 'track') {
        this.playTrack(finished);
        return;
      }
      this.history.unshift(finished);
      if (this.history.length > 20) this.history.pop();
      if (this.loopMode === 'queue') {
        this.tracks.push(finished);
      }
    }

    const next = this.tracks.shift();
    if (next) {
      this.playTrack(next);
      return;
    }

    this.current = null;
    this.resource = null;
    this.isPaused = false;
    updatePresenceFromQueues(this.client);
    this._cleanupOldNowPlaying(false);

    if (config.music.leaveOnEndSeconds > 0) {
      this.textChannel
        ?.send(`✅ Queue finished. Leaving voice channel in **${config.music.leaveOnEndSeconds}s** if nothing else is queued.`)
        .catch(() => {});
      this.idleTimer = setTimeout(() => {
        if (!this.current) this.destroy();
      }, config.music.leaveOnEndSeconds * 1000);
    } else {
      this.destroy();
    }
  }

  async _cleanupOldNowPlaying(allowDelete = true) {
    if (!this.nowPlayingMessage) return;
    const msg = this.nowPlayingMessage;
    this.nowPlayingMessage = null;

    if (allowDelete && config.music.autoDeleteOldNowPlaying) {
      await msg.delete().catch(() => {});
      return;
    }

    const rows = msg.components?.map((row) =>
      new ActionRowBuilder().addComponents(
        row.components.map((btn) => ButtonBuilder.from(btn).setDisabled(true))
      )
    );
    if (rows?.length) await msg.edit({ components: rows }).catch(() => {});
  }

  buildNowPlayingEmbed() {
    if (!this.current) {
      return new EmbedBuilder().setTitle('Nothing Playing').setColor(0x95a5a6);
    }
    const track = this.current;
    const loopLabel = this.loopMode === 'track' ? '🔂 Track' : this.loopMode === 'queue' ? '🔁 Queue' : 'Off';

    const embed = new EmbedBuilder()
      .setTitle(this.isPaused ? '⏸️ Paused' : '🎵 Now Playing')
      .setDescription(`**[${track.title}](${track.url})**\n${buildProgressBar(this.getElapsedMs(), track.duration, track.isLive)}`)
      .setColor(this.isPaused ? 0xf1c40f : 0x5865f2)
      .addFields(
        { name: 'Channel', value: track.author || 'Unknown', inline: true },
        { name: 'Volume', value: `${this.volume}%`, inline: true },
        { name: 'Loop', value: loopLabel, inline: true },
        { name: 'Requested By', value: `<@${track.requestedBy.id}>`, inline: true },
        { name: 'Up Next', value: `${this.tracks.length} track(s)`, inline: true }
      )
      .setFooter({ text: 'Use the buttons below or /queue to manage playback' })
      .setTimestamp();

    if (track.thumbnail) embed.setThumbnail(track.thumbnail);
    return embed;
  }

  buildControlRows() {
    if (!config.music.showButtons) return [];

    const row1 = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('music_prev').setEmoji('⏮️').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId('music_pause')
        .setEmoji(this.isPaused ? '▶️' : '⏸️')
        .setStyle(this.isPaused ? ButtonStyle.Success : ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('music_skip').setEmoji('⏭️').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('music_stop').setEmoji('⏹️').setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId('music_shuffle').setEmoji('🔀').setStyle(ButtonStyle.Secondary)
    );

    const row2 = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('music_voldown').setLabel('-10%').setEmoji('🔉').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('music_volup').setLabel('+10%').setEmoji('🔊').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId('music_loop')
        .setLabel(`Loop: ${this.loopMode}`)
        .setEmoji('🔁')
        .setStyle(this.loopMode === 'off' ? ButtonStyle.Secondary : ButtonStyle.Success),
      new ButtonBuilder().setCustomId('music_queue').setLabel('Queue').setEmoji('📜').setStyle(ButtonStyle.Secondary)
    );

    return [row1, row2];
  }

  async sendNowPlayingMessage() {
    if (!this.textChannel) return;
    await this._cleanupOldNowPlaying(true);

    const msg = await this.textChannel
      .send({ embeds: [this.buildNowPlayingEmbed()], components: this.buildControlRows() })
      .catch(() => null);
    this.nowPlayingMessage = msg;
  }

  async refreshNowPlayingMessage() {
    if (!this.nowPlayingMessage || !this.current) return;
    await this.nowPlayingMessage
      .edit({ embeds: [this.buildNowPlayingEmbed()], components: this.buildControlRows() })
      .catch(() => {});
  }

  togglePause() {
    if (!this.current) return null;
    if (this.isPaused) {
      this.player.unpause();
      if (this.pausedAt) {
        this.playStartedAt += Date.now() - this.pausedAt;
        this.pausedAt = null;
      }
      this.isPaused = false;
    } else {
      this.player.pause();
      this.pausedAt = Date.now();
      this.isPaused = true;
    }
    return this.isPaused;
  }

  pause() {
    if (!this.current || this.isPaused) return false;
    this.player.pause();
    this.pausedAt = Date.now();
    this.isPaused = true;
    return true;
  }

  resume() {
    if (!this.current || !this.isPaused) return false;
    this.player.unpause();
    if (this.pausedAt) {
      this.playStartedAt += Date.now() - this.pausedAt;
      this.pausedAt = null;
    }
    this.isPaused = false;
    return true;
  }

  skip(toPosition = 1) {
    if (!this.current) return false;
    if (toPosition > 1) {
      this.tracks.splice(0, toPosition - 1);
    }
    this.player.stop(true);
    return true;
  }

  async playPrevious() {
    if (!this.current && this.history.length === 0) return null;
    if (this.current && (this.getElapsedMs() > 5000 || this.history.length === 0)) {
      await this.seek(0);
      return { restarted: true, track: this.current };
    }
    const prev = this.history.shift();
    if (!prev) return null;
    if (this.current) this.tracks.unshift(this.current);
    this.manualStop = true;
    this.player.stop(true);
    await this.playTrack(prev);
    return { restarted: false, track: prev };
  }

  async seek(seconds) {
    if (!this.current) return false;
    if (this.current.isLive) return false;
    this.isSeeking = true;
    this.player.stop(true);
    await this.playTrack(this.current, seconds);
    return true;
  }

  setVolume(level) {
    const clamped = Math.max(0, Math.min(config.music.maxVolume, Math.round(level)));
    this.volume = clamped;
    this.resource?.volume?.setVolume(clamped / 100);
    return clamped;
  }

  cycleLoop() {
    const order = ['off', 'track', 'queue'];
    this.loopMode = order[(order.indexOf(this.loopMode) + 1) % order.length];
    return this.loopMode;
  }

  shuffle() {
    for (let i = this.tracks.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [this.tracks[i], this.tracks[j]] = [this.tracks[j], this.tracks[i]];
    }
  }

  destroy() {
    this.clearTimers();
    this.manualStop = true;
    this.current = null;
    this.tracks = [];
    this._killProcesses();
    this._cleanupOldNowPlaying(false);
    try {
      this.player.stop(true);
    } catch {}
    if (this.connection && this.connection.state.status !== VoiceConnectionStatus.Destroyed) {
      try {
        this.connection.destroy();
      } catch {}
    }
    queues.delete(this.guildId);
    updatePresenceFromQueues(this.client);
  }
}

function getQueue(guildId) {
  return queues.get(guildId) || null;
}

function getOrCreateQueue(guild, textChannel) {
  let queue = queues.get(guild.id);
  if (!queue) {
    queue = new GuildQueue(guild, textChannel);
    queues.set(guild.id, queue);
  } else if (textChannel) {
    queue.textChannel = textChannel;
  }
  return queue;
}

/**
 * Validates that the user is in the same voice channel (and has DJ role if configured).
 * Returns an error string or null if allowed.
 */
function checkVoiceControl(interaction, queue, requireDJ = false) {
  const userVC = interaction.member?.voice?.channel;
  if (!userVC) return 'You must be in a voice channel first.';

  const botVCId = interaction.guild.members.me?.voice?.channelId;
  if (queue && botVCId && userVC.id !== botVCId) {
    return `You must be in <#${botVCId}> to control music.`;
  }

  if (requireDJ && isValidId(config.music.djRoleId)) {
    const member = interaction.member;
    const isAdminOrMod =
      member.permissions.has(PermissionFlagsBits.Administrator) ||
      member.permissions.has(PermissionFlagsBits.ManageGuild) ||
      member.permissions.has(PermissionFlagsBits.MoveMembers);
    const hasDJRole = member.roles.cache.has(config.music.djRoleId);
    const listeners = userVC.members.filter((m) => !m.user.bot).size;

    if (!isAdminOrMod && !hasDJRole && listeners > 1) {
      return `You need the <@&${config.music.djRoleId}> role to use this control while others are listening.`;
    }
  }

  return null;
}

function buildQueueEmbed(queue, page = 1) {
  const perPage = 10;
  const totalPages = Math.max(1, Math.ceil(queue.tracks.length / perPage));
  const safePage = Math.min(totalPages, Math.max(1, page));
  const start = (safePage - 1) * perPage;
  const slice = queue.tracks.slice(start, start + perPage);

  const nowLine = queue.current
    ? `**[${queue.current.title}](${queue.current.url})** — \`${queue.current.isLive ? 'LIVE' : formatDuration(queue.current.duration)}\` (<@${queue.current.requestedBy.id}>)`
    : 'Nothing playing';

  const upcomingLines =
    slice.length > 0
      ? slice
          .map(
            (t, idx) =>
              `**${start + idx + 1}.** [${t.title}](${t.url}) — \`${t.isLive ? 'LIVE' : formatDuration(t.duration)}\` (<@${t.requestedBy.id}>)`
          )
          .join('\n')
      : '*Queue is empty.*';

  return new EmbedBuilder()
    .setTitle(`🎶 Music Queue (${queue.tracks.length} upcoming)`)
    .setColor(0x5865f2)
    .addFields(
      { name: 'Now Playing', value: nowLine.slice(0, 1024), inline: false },
      { name: 'Up Next', value: upcomingLines.slice(0, 1024), inline: false }
    )
    .setFooter({
      text: `Page ${safePage}/${totalPages} • Volume: ${queue.volume}% • Loop: ${queue.loopMode}`,
    })
    .setTimestamp();
}

module.exports = {
  getQueue,
  getOrCreateQueue,
  resolveTracks,
  checkVoiceControl,
  buildQueueEmbed,
  formatDuration,
  parseSeekTime,
};