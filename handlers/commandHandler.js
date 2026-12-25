const fs = require('fs');
const path = require('path');

function loadCommands(client) {
  const commandsPath = path.join(__dirname, '..', 'commands');
  let loadedCount = 0;

  function scanDirectory(dir, category) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        scanDirectory(fullPath, entry.name);
      } else if (entry.name.endsWith('.js')) {
        const command = require(fullPath);
        if (command.data && command.execute) {
          command.category = command.category || category || 'General';
          client.commands.set(command.data.name, command);
          loadedCount++;
        } else {
          console.warn(`[WARN] Command at ${fullPath} is missing "data" or "execute".`);
        }
      }
    }
  }

  scanDirectory(commandsPath, 'General');
  console.log(`[COMMANDS] Loaded ${loadedCount} slash commands.`);
}

module.exports = loadCommands;
