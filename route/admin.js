const express = require('express');
const checkRole = require('../middleware/checkRole'); // NEW
const { setQuestion } = require('../controller/question');
const {suspendUser,unsuspendUser,deleteUser,adjustPrice,addItem,deleteItem,fetchUsers,sendNotification, getAdminProfile, fetchReferrals, createMission, addToWhitelist, editWhitelistEntry, removeFromWhitelist} = require('../controller/adminCtrl');
const { upload } = require('../controller/uploadProfilePic');
const {createPresaleRound,getPresaleRounds,setActiveRound,addWallet,blockWallet,deleteWallet} = require('../controller/presaleController');
const { checkPermission } = require('../middleware/checkPermission');
const { getAdminDashboardData } = require('../utilis/dashboardAdmin');

const routers = express.Router();

// ✅ Use checkRole instead of isAdmin
routers.get('/get-referrals', checkRole('Admin', 'Master'), fetchReferrals);  
routers.get('/get-all-users', checkRole('Master', 'Admin'), checkPermission('user_list'), fetchUsers);
routers.get('/admin-profile', checkRole('Admin', 'Master'), getAdminProfile); // NEW
routers.get('/get-dashboard', checkRole('Admin', 'Master'), getAdminDashboardData); // NEW
routers.post('/create-questions', checkRole('Admin', 'Master'), checkPermission('missions'), setQuestion);
routers.patch('/suspend-user/:userId', checkRole('Admin', 'Master'), checkPermission('account_management'), suspendUser);
routers.patch('/unsuspend-user/:userId', checkRole('Admin', 'Master'), checkPermission('account_management'), unsuspendUser);
routers.delete('/delete-user/:userId', checkRole('Admin', 'Master'), checkPermission('account_management'), deleteUser);
routers.patch('/edit-price/:id', checkRole('Admin', 'Master'), checkPermission('shop'), adjustPrice);
routers.post('/add-product', checkRole('Admin', 'Master'), upload.array('file', 3), checkPermission('shop'), addItem);
routers.delete('/delete-item/:id', checkRole('Admin', 'Master'), checkPermission('shop'), deleteItem);
routers.post('/send-notification', checkRole('Admin', 'Master'), checkPermission('notifications'), sendNotification);
routers.post('/create-mission', checkRole('Admin', 'Master'), checkPermission('missions'), createMission); // NEW
routers.post('/add-whitelist', checkRole('Admin','Master'), checkPermission(), addToWhitelist)
routers.delete('/remove-whitelist/:walletAddress', checkRole('Admin','Master'), checkPermission(), removeFromWhitelist)
routers.patch('/edit-whitelist/:walletAddress', checkRole('Admin','Master'), checkPermission(), editWhitelistEntry)

// 💡 Optional: Only Master can manage presale rounds (if needed)
routers.post('/create-round', checkRole('Master'), createPresaleRound);
routers.get('/all-rounds', checkRole('Admin', 'Master'), checkPermission('token_presale'), getPresaleRounds);
routers.patch('/set-active/:roundId', checkRole('Admin', 'Master'), checkPermission('token_presale'), setActiveRound);
routers.post('/add-wallet', checkRole('Admin', 'Master'), checkPermission('token_presale'), addWallet);
routers.post('/block-wallet', checkRole('Admin', 'Master'), checkPermission('token_presale'), blockWallet);
routers.post('/delete-wallet', checkRole('Admin', 'Master'), checkPermission('token_presale'), deleteWallet);

module.exports = routers;
