const { ActivityType } = require('discord.js');
const { config } = require('./config');
const pkg = require('../package.json');

const ACTIVITY_TYPE_MAP = {
  playing: ActivityType.Playing,
  streaming: ActivityType.Streaming,
  listening: ActivityType.Listening,
  watching: ActivityType.Watching,
  competing: ActivityType.Competing,
  custom: ActivityType.Custom,
};

const VALID_ONLINE_STATUSES = new Set(['online', 'idle', 'dnd', 'invisible']);

let rotationTimer = null;
let currentIndex = 0;
let manualOverride = null; // { type, text, status, url }
let activeTrackTitle = null;
let getActivePlayerCountFn = () => 0;

function registerPlayerCountProvider(fn) {
  getActivePlayerCountFn = fn;
}

function formatUptime(ms) {
  const totalSec = Math.floor((ms || 0) / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
}

function resolvePlaceholders(template, client) {
  const servers = client.guilds.cache.size;
  const members = client.guilds.cache.reduce((sum, g) => sum + (g.memberCount || 0), 0);
  const channels = client.channels.cache.size;
  const commands = client.commands?.size || 0;
  const ping = Math.max(0, Math.round(client.ws.ping || 0));
  const uptime = formatUptime(client.uptime);
  const playing = getActivePlayerCountFn();
  const track = activeTrackTitle || 'Nothing';

  return String(template || '')
    .replaceAll('{servers}', String(servers))
    .replaceAll('{members}', String(members))
    .replaceAll('{channels}', String(channels))
    .replaceAll('{commands}', String(commands))
    .replaceAll('{ping}', String(ping))
    .replaceAll('{uptime}', uptime)
    .replaceAll('{playing}', String(playing))
    .replaceAll('{track}', track)
    .replaceAll('{version}', pkg.version || '1.0.0')
    .slice(0, 128);
}

function applyActivity(client, entry) {
  if (!client?.user || !config.status.enabled) return;

  const rawType = String(entry?.type || 'Playing').toLowerCase();
  const type = ACTIVITY_TYPE_MAP[rawType] ?? ActivityType.Playing;
  const text = resolvePlaceholders(entry?.text || '', client);

  const rawStatus = String(entry?.status || config.status.onlineStatus || 'online').toLowerCase();
  const status = VALID_ONLINE_STATUSES.has(rawStatus) ? rawStatus : 'online';

  if (!text) {
    client.user.setPresence({ activities: [], status, afk: config.status.afk });
    return;
  }

  const activity = { name: text, type };

  if (type === ActivityType.Custom) {
    activity.state = text;
  } else if (type === ActivityType.Streaming) {
    const url = String(entry?.url || '').trim();
    const isValidStreamUrl = /^https?:\/\/(www\.)?(twitch\.tv|youtube\.com)\//i.test(url);
    if (isValidStreamUrl) {
      activity.url = url;
    } else {
      console.warn('[PRESENCE] Streaming status requires a valid Twitch or YouTube URL; falling back to Playing.');
      activity.type = ActivityType.Playing;
    }
  }

  client.user.setPresence({
    activities: [activity],
    status,
    afk: config.status.afk,
  });
}

function tickPresence(client) {
  if (!client?.user) return;

  if (!config.status.enabled) {
    client.user.setPresence({
      activities: [],
      status: VALID_ONLINE_STATUSES.has(config.status.onlineStatus) ? config.status.onlineStatus : 'online',
      afk: config.status.afk,
    });
    return;
  }

  // Priority 1: Live /status set override
  if (manualOverride) {
    applyActivity(client, manualOverride);
    return;
  }

  // Priority 2: Now Playing override (when music is active)
  if (config.status.showNowPlaying && activeTrackTitle) {
    applyActivity(client, {
      type: config.status.nowPlaying.type,
      text: config.status.nowPlaying.text,
      status: config.status.nowPlaying.onlineStatus,
    });
    return;
  }

  // Priority 3: Configured activity list (single or rotating)
  const list = config.status.activities;
  if (!list || list.length === 0) return;

  const entry = list[currentIndex % list.length];
  applyActivity(client, entry);
  currentIndex = (currentIndex + 1) % list.length;
}

function startPresence(client) {
  if (rotationTimer) {
    clearInterval(rotationTimer);
    rotationTimer = null;
  }

  currentIndex = 0;
  tickPresence(client);

  if (config.status.enabled && config.status.rotate && config.status.activities.length > 0) {
    const intervalMs = Math.max(10, config.status.rotateIntervalSeconds) * 1000;
    rotationTimer = setInterval(() => tickPresence(client), intervalMs);
  }
}

function refreshPresence(client) {
  startPresence(client);
}

function setManualOverride(client, override) {
  manualOverride = override;
  tickPresence(client);
}

function clearManualOverride(client) {
  manualOverride = null;
  tickPresence(client);
}

function setNowPlayingStatus(client, trackTitle) {
  activeTrackTitle = trackTitle || null;
  tickPresence(client);
}

module.exports = {
  registerPlayerCountProvider,
  startPresence,
  refreshPresence,
  setManualOverride,
  clearManualOverride,
  setNowPlayingStatus,
  VALID_ONLINE_STATUSES,
  ACTIVITY_TYPE_MAP,
};