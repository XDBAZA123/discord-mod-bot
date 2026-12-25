const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DATA_DIR = path.join(__dirname, '..', 'data');
const WARNINGS_FILE = path.join(DATA_DIR, 'warnings.json');

function ensureStoreExists() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(WARNINGS_FILE)) {
    fs.writeFileSync(WARNINGS_FILE, JSON.stringify({}, null, 2), 'utf8');
  }
}

function readAllWarnings() {
  ensureStoreExists();
  try {
    const raw = fs.readFileSync(WARNINGS_FILE, 'utf8');
    return JSON.parse(raw || '{}');
  } catch (error) {
    console.error('[WARNINGS] Failed to read warnings.json, resetting object:', error);
    return {};
  }
}

function writeAllWarnings(data) {
  ensureStoreExists();
  const tempFile = `${WARNINGS_FILE}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tempFile, WARNINGS_FILE);
}

function addWarning(guildId, userId, moderatorId, reason) {
  const store = readAllWarnings();
  if (!store[guildId]) store[guildId] = {};
  if (!store[guildId][userId]) store[guildId][userId] = [];

  const entry = {
    id: crypto.randomBytes(4).toString('hex').toUpperCase(),
    moderatorId,
    reason,
    timestamp: Date.now(),
  };

  store[guildId][userId].push(entry);
  writeAllWarnings(store);
  return { entry, total: store[guildId][userId].length };
}

function getWarnings(guildId, userId) {
  const store = readAllWarnings();
  return store[guildId]?.[userId] || [];
}

function clearWarnings(guildId, userId) {
  const store = readAllWarnings();
  const count = store[guildId]?.[userId]?.length || 0;
  if (store[guildId] && store[guildId][userId]) {
    delete store[guildId][userId];
    writeAllWarnings(store);
  }
  return count;
}

module.exports = { addWarning, getWarnings, clearWarnings };
