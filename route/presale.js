const express = require('express');
const { getActiveRound, isWalletEligible } = require('../controller/presaleController');
const { authenticateUser } = require('../middleware/auth');
const router = express.Router();


router.use(authenticateUser);


router.get('/active', getActiveRound);
router.post('/check-wallet',isWalletEligible);

module.exports = router;