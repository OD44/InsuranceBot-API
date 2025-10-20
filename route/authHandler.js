const express = require('express');
const { registerAccount, loginAccount, logout, resendOTP, resetPassword, verifyRegOTP, verifyLoginOTP, resendLoginOTP, verifyPassOtp, sendResetOtp, resendResetOtp, makeFirstAdmin, validateReferralCode, createOrUpdateAdmin } = require('../controller/auth');
const { isLoggedIn } = require('../middleware/auth');
const { checkPermission } = require('../middleware/checkPermission');
const checkRole = require('../middleware/checkRole');

const authRouter = express.Router();

authRouter.post('/referral', validateReferralCode)
authRouter.post('/register', registerAccount)
authRouter.post("/verify-otp", verifyRegOTP);
authRouter.post("/resend-otp", resendOTP);
authRouter.post('/login', loginAccount)
authRouter.post('/verify-login', verifyLoginOTP)
authRouter.post('/resend-login', resendLoginOTP)
authRouter.post('/logout', isLoggedIn, logout)
authRouter.post('/reset', sendResetOtp)
authRouter.post('/verify-reset', verifyPassOtp)
authRouter.post('/resend-reset', resendResetOtp)
authRouter.post('/reset-password', resetPassword)
authRouter.post('/referrral', validateReferralCode)



authRouter.post("/admin/create-admin",checkRole('Master'), createOrUpdateAdmin);



module.exports = authRouter;