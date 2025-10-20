const express = require('express');
const { updateProfile, getUserInfo, getTier, getUserNotifications, markAsRead } = require('../controller/updateProfile');
const { uploadProfilePicture, upload, uploadProfileBanner, getProfileMedia } = require('../controller/uploadProfilePic');
const { authenticateUser } = require('../middleware/auth');
// const { fetchLeaderboard } = require('../controller/leaderBoard');
const { claimPoints, claimTelegramPoints, claimDiscordPoints, claimTwitterPoints, socialMissionVerify, claim4HourPoints } = require('../controller/mission');
const { getAllQuestions, submitAnswer } = require('../controller/question');
const { getDashboardData } = require('../utilis/dashboardData');
const { getLeaderboard } = require('../controller/leaderBoard');
const router = express.Router();



router.use(authenticateUser);
router.get('/dashboard', getDashboardData);
router.put('/update-profile', updateProfile);
router.get('/profile-info', getUserInfo);
router.get('/tier-info', getTier);
router.post('/upload-picture',upload.single('file'), uploadProfilePicture);
router.post('/upload-banner',upload.single('file'), uploadProfileBanner);
router.get('/profile-picture', getProfileMedia);
router.post('/claim-point', claimPoints);
router.post('/points/claim-4hour', claim4HourPoints);
router.post('/claim/telegram', claimTelegramPoints);
router.post('/claim/discord', claimDiscordPoints);
router.post('/claim/twitter', claimTwitterPoints);
router.post('/social-missions/verify', socialMissionVerify);
router.post('/questions/:id/answer', submitAnswer);
router.get('/get-notification', getUserNotifications);
router.patch('/notification/:id/read', markAsRead); // Mark notification as read (not implemented in controller yet)


module.exports = router;