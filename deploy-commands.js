require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { REST, Routes } = require('discord.js');

const { TOKEN, CLIENT_ID, GUILD_ID } = process.env;

if (!TOKEN || !CLIENT_ID || !GUILD_ID) {
  console.error('[FATAL] Missing TOKEN, CLIENT_ID, or GUILD_ID in .env file.');
  process.exit(1);
}

const commands = [];
const commandsPath = path.join(__dirname, 'commands');

function collectCommands(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectCommands(fullPath);
    } else if (entry.name.endsWith('.js')) {
      const command = require(fullPath);
      if (command.data && command.execute) {
        commands.push(command.data.toJSON());
      } else {
        console.warn(`[WARN] Skipping ${fullPath}: missing "data" or "execute".`);
      }
    }
  }
}

collectCommands(commandsPath);

const rest = new REST({ version: '10' }).setToken(TOKEN);

(async () => {
  try {
    console.log(`[DEPLOY] Refreshing ${commands.length} guild slash commands...`);
    const data = await rest.put(
      Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID),
      { body: commands }
    );
    console.log(`[DEPLOY] Successfully registered ${data.length} slash commands.`);
  } catch (error) {
    console.error('[DEPLOY] Failed to register commands:', error);
    process.exit(1);
  }
})();
