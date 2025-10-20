const express = require('express');
const discordRouter = express.Router();
const { getDiscordAuthUrl, handleDiscordCallback } = require('../botLogic.js');
const { isLoggedIn } = require('../middleware/auth');

// Redirect user to Discord login
discordRouter.get('/connect', (req, res) => {
  const userId = req.query.userId; // Pass this in frontend or get from session
  const url = getDiscordAuthUrl(userId);
  res.redirect(url);
});

// Handle callback from Discord OAuth
discordRouter.get('/callback', async (req, res) => {
  const { code, state } = req.query;
  try {
    await handleDiscordCallback(code, state); // state contains the userId
    res.redirect('https://discord.gg/WaVG4Mse'); // or send JSON
  } catch (err) {
    console.error('OAuth callback error:', err.message);
    res.redirect('/discord-failed');
  }
});

module.exports = discordRouter;
