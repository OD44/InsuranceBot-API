const express = require('express');
const { getLeaderboard } = require('../controller/leaderBoard');
const { getAllQuestions } = require('../controller/question');
const publicRouter = express.Router();

// Fetch LeaderBoard(won't use token)
publicRouter.get('/leaderboard',getLeaderboard)
publicRouter.get('/questions', getAllQuestions); // Fetch all questions (public route)
module.exports = publicRouter;