const express = require('express');
const { startGame, makeSelection, cashout, getGameById, getActiveGame, getGameGrid, autoPlay } = require('../controller/miniGame');
const { authenticateUser } = require('../middleware/auth');
const miniGameRouter = express.Router();

miniGameRouter.use(authenticateUser);

miniGameRouter.get('/:gameId', getGameById);
miniGameRouter.post('/start', startGame);
miniGameRouter.post('/:gameId/select', makeSelection);
miniGameRouter.post('/:gameId/cashout', cashout);
miniGameRouter.get('/active', getActiveGame);
miniGameRouter.post('/autoplay', autoPlay);
miniGameRouter.get('/grid/:difficulty', getGameGrid);

module.exports = miniGameRouter;