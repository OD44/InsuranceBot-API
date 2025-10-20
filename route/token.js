const express = require('express');
const { authenticateUser } = require('../middleware/auth');
const { buyTokens } = require('../controller/pretokenController');
const { getDashboardData } = require('../utilis/pretokenDashboard');

const tokRouter = express.Router();


tokRouter.use(authenticateUser);


tokRouter.post('/buy-token', buyTokens);
tokRouter.get('/dashboard', getDashboardData);

module.exports = tokRouter;