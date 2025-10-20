const { Client, GatewayIntentBits } = require('discord.js');
require('dotenv').config();

const discordClient = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers],
});

discordClient.login(process.env.DISCORD_BOT_TOKEN);
