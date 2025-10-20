require("dotenv").config();
const express = require("express");
const bodyParser = require("body-parser");
const router = require("./route/handler");
const bcrypt = require("bcryptjs");
const passport = require("passport");
const {isLoggedIn} = require("./middleware/auth");
const routers = require('./route/admin')
const mongoose = require('mongoose');
const authRouter = require("./route/authHandler");
const shopRouter = require('./route/shopRoute.js');
const publicRouter = require("./route/public.js");
const server = require("./server.js");
const connectDB = require("./connectDB/connect.js");
const assetRouter = require("./server.js");
const miniGameRouter = require("./route/miniGame.js");
const transactionRouter = require("./route/transactionRoute.js");
const TelegramBot = require('node-telegram-bot-api');
const User = require("./model/user.js");
const crypto = require('crypto');
const presaleRouter = require("./route/presale.js");
const checkRole = require("./middleware/checkRole.js");
const tokRouter = require('./route/token.js')
const path = require('path');
const leaderboardRouter = require("./route/leaderboardRoute.js");
const { assignTelegramTokenToUser } = require("./telegramBot.js");


const port = process.env.PORT || 6040;
const app = express();
app.use(express.json(limit = '600mb'));
app.use(express.urlencoded({ extended: true, limit: '600mb' }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use(server);

app.listen(port, () => {
    connectDB();
    console.log(`server connected on ${port}`)
});

app.use('/auth', authRouter);
app.use('/user', isLoggedIn, router);
app.use('/shop', shopRouter)
app.use('/mini-game', miniGameRouter)
app.use('/admin', checkRole('Admin', 'Master'), routers);
app.use('/public', publicRouter);
app.use('/api', assetRouter);
app.use('/transactions',transactionRouter);
app.use('/presale', presaleRouter);
app.use('/token', tokRouter);
app.use('/leaderboard', leaderboardRouter);



  

  app.post('/api/telegram/token', async (req, res) => {
	try {
	  const userId = req.user?.id || req.body.userId;
	  if (!userId) {
		return res.status(400).json({ success: false, message: 'User ID is required' });
	  }
  
	  const token = await assignTelegramTokenToUser(userId);
	  const botUsername = process.env.TELEGRAM_BOT_USERNAME; // Add this to your .env
	  const deepLink = `https://t.me/testkookie_bot?start=${token}`;
  
	  res.json({ success: true, link: deepLink });
	} catch (err) {
	  console.error('Telegram token error:', err.message);
	  res.status(500).json({ success: false, message: err.message });
	}
  });
  

console.log('🤖 Bot is running...');

app.get('/', (req, res) => {
  res.send('✅ Kookie Backend is Live and Running!');
});

app.all('*', (req, res) => {
	res
		.status(404)
		.json(
			`${req.method} - route '${req.originalUrl}' isn't available on Kookie WebApp`
		);
});