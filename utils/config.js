const path = require('path');

const CONFIG_PATH = path.join(__dirname, '..', 'config.json');

function isValidId(value) {
  return typeof value === 'string' && /^\d{17,20}$/.test(value.trim());
}

function buildConfig(raw = {}) {
  const rawStatus = raw.status || {};
  const rawNowPlaying = rawStatus.nowPlaying || {};
  const rawMusic = raw.music || {};

  return {
    verificationChannelId: raw.verificationChannelId?.trim() || '',
    verificationReviewChannelId: raw.verificationReviewChannelId?.trim() || '',
    modLogChannelId: raw.modLogChannelId?.trim() || '',
    welcomeChannelId: raw.welcomeChannelId?.trim() || '',
    leaveChannelId: raw.leaveChannelId?.trim() || '',
    verifiedRoleIds: Array.isArray(raw.verifiedRoleIds)
      ? raw.verifiedRoleIds.map((id) => String(id).trim()).filter(isValidId)
      : [],
    unverifiedRoleId: raw.unverifiedRoleId?.trim() || '',

    status: {
      enabled: rawStatus.enabled !== false,
      onlineStatus: rawStatus.onlineStatus || 'online',
      afk: Boolean(rawStatus.afk),
      rotate: rawStatus.rotate !== false,
      rotateIntervalSeconds: Math.max(10, Number(rawStatus.rotateIntervalSeconds) || 30),
      showNowPlaying: rawStatus.showNowPlaying !== false,
      nowPlaying: {
        type: rawNowPlaying.type || 'Listening',
        text: rawNowPlaying.text || '🎵 {track}',
        onlineStatus: rawNowPlaying.onlineStatus || rawStatus.onlineStatus || 'online',
      },
      activities: Array.isArray(rawStatus.activities) && rawStatus.activities.length > 0
        ? rawStatus.activities
        : [{ type: 'Watching', text: '{members} members', status: 'online' }],
    },

    music: {
      defaultVolume: Math.min(200, Math.max(0, Number(rawMusic.defaultVolume ?? 80))),
      maxVolume: Math.min(200, Math.max(10, Number(rawMusic.maxVolume ?? 200))),
      maxQueueSize: Math.max(1, Number(rawMusic.maxQueueSize ?? 100)),
      leaveOnEndSeconds: Math.max(0, Number(rawMusic.leaveOnEndSeconds ?? 60)),
      leaveOnEmptySeconds: Math.max(0, Number(rawMusic.leaveOnEmptySeconds ?? 30)),
      selfDeaf: rawMusic.selfDeaf !== false,
      djRoleId: rawMusic.djRoleId?.trim() || '',
      ytdlpPath: rawMusic.ytdlpPath?.trim() || 'yt-dlp',
      showButtons: rawMusic.showButtons !== false,
      autoDeleteOldNowPlaying: rawMusic.autoDeleteOldNowPlaying !== false,
    },
  };
}

function loadRawConfig() {
  delete require.cache[require.resolve(CONFIG_PATH)];
  return require(CONFIG_PATH);
}

const config = buildConfig(loadRawConfig());

/**
 * Reloads config.json from disk and mutates `config` in place so all modules see updates live.
 */
function reloadConfig() {
  const updated = buildConfig(loadRawConfig());
  Object.assign(config, updated);
  return config;
}

module.exports = { config, isValidId, reloadConfig };