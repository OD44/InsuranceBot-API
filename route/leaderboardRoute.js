const express = require('express');
const leaderboardRouter = express.Router();
const { getLeaderboard } = require('../controller/leaderBoard');

// ✅ GET Leaderboard
// Example: /api/leaderboard?country=Nigeria&type=low&limit=10&username=samuel
leaderboardRouter.get('/', getLeaderboard);

module.exports = leaderboardRouter;