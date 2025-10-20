// botLogic.js
const { Client, GatewayIntentBits } = require('discord.js');
const axios = require('axios');
const User = require('./model/user.js'); // Adjust the path as necessary
require('dotenv').config();

const DISCORD_CLIENT_ID = process.env.DISCORD_CLIENT_ID;
const DISCORD_CLIENT_SECRET = process.env.DISCORD_CLIENT_SECRET;
const DISCORD_REDIRECT_URI = process.env.DISCORD_REDIRECT_URI;
const DISCORD_BOT_TOKEN = process.env.DISCORD_BOT_TOKEN;
const DISCORD_GUILD_ID = process.env.DISCORD_GUILD_ID;

// ✅ Initialize Discord bot
const discordClient = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers],
});

// ✅ Start Discord bot
const startDiscordBot = () => {
  discordClient.once('ready', () => {
    console.log(`🤖 Discord bot is ready as ${discordClient.user.tag}`);
  });

  // ✅ Detect when user joins the server
  discordClient.on('guildMemberAdd', async (member) => {
    const discordId = member.id;
    try {
      const user = await User.findOne({ discord_id: discordId });
      if (!user) return console.log(`❌ No user linked with Discord ID: ${discordId}`);

      if (user.discordRewarded) {
        console.log(`🔁 ${user.user_name} already rewarded for Discord join.`);
        return;
      }

      user.kookiePoints += 60;
      user.discordRewarded = true;
      user.socialMedia.discord = true;
      await user.save();
      console.log(`✅ Awarded 60 points to ${user.user_name}`);
    } catch (err) {
      console.error(`❌ Error processing new join:`, err.message);
    }
  });

  discordClient.login(DISCORD_BOT_TOKEN);
};

discordClient.on('guildMemberRemove', async (member) => {
  const discordId = member.id;

  try {
    const user = await User.findOne({ discord_id: discordId });

    if (!user) return console.log(`👤 User with Discord ID ${discordId} not found.`);

    // Only remove points if they had been rewarded before
    if (user.discordRewarded) {
      user.kookiePoints = Math.max(user.kookiePoints - 60, 0); // Prevent going below 0
      user.discordRewarded = false;
      user.socialMedia.discord = false;

      await user.save();

      console.log(`❌ ${user.user_name} left the server — 60 Kookie points removed.`);
    } else {
      console.log(`⚠️ ${user.user_name} left but had not been rewarded.`);
    }
  } catch (err) {
    console.error(`Error on member leave:`, err.message);
  }
});


// ✅ Handle OAuth2: Redirect user to Discord
const getDiscordAuthUrl = (userId) => {
  return `https://discord.com/api/oauth2/authorize?client_id=${DISCORD_CLIENT_ID}&redirect_uri=${encodeURIComponent(DISCORD_REDIRECT_URI)}&response_type=code&scope=identify&state=${userId}`;
};

// ✅ Handle OAuth2 callback: link account
const handleDiscordCallback = async (code, userId) => {
  if (!code || !userId) throw new Error('Missing code or user ID');

  // Exchange code for access token
  const tokenRes = await axios.post('https://discord.com/api/oauth2/token', new URLSearchParams({
    client_id: DISCORD_CLIENT_ID,
    client_secret: DISCORD_CLIENT_SECRET,
    grant_type: 'authorization_code',
    code,
    redirect_uri: DISCORD_REDIRECT_URI,
    scope: 'identify'
  }), {
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
  });

  const accessToken = tokenRes.data.access_token;

  // Get Discord user info
  const userInfo = await axios.get('https://discord.com/api/users/@me', {
    headers: { Authorization: `Bearer ${accessToken}` }
  });

  const discordId = userInfo.data.id;

  // Save Discord ID to user
  const user = await User.findById(userId);
  if (!user) throw new Error('User not found');

  user.discord_id = discordId;
  user.socialMedia.discord = true;
  await user.save();

  return { success: true, message: 'Discord connected' };
};

module.exports = {
  startDiscordBot,
  getDiscordAuthUrl,
  handleDiscordCallback
};


