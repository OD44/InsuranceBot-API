require("dotenv").config();
const mongoose = require('mongoose')
const {isStrongPassword} = require("validator");
const User = require("../model/user");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const { default: axios } = require("axios");
const crypto = require('crypto');
const { sendContactEmail } = require("../middleware/nodemailerMiddleware");
const { transporter } = require("../middleware/nodemailerMiddleware");
const Otp = require("../model/otp"); 
const referralsModel = require("../model/referral");
const blacklist = new Set();
const userDashboardModel = require("../model/userDashboard");
const PointService = require("../middleware/pointService");

// Generate Random String
const generateRandom = () => {
    return Math.random().toString(36).substring(2, 12) + Date.now().toString(36);
};

// Generate OTP
const generateOTP = () => {
    return crypto.randomInt(10000, 99999).toString();
};

// Generate Referral Code
const generateReferralCode = async () => {
    const generateCode = () => {
        const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
        const digits = '0123456789';

        return (
            letters[Math.floor(Math.random() * letters.length)] +
            letters[Math.floor(Math.random() * letters.length)] +
            digits[Math.floor(Math.random() * digits.length)] +
            digits[Math.floor(Math.random() * digits.length)] +
            digits[Math.floor(Math.random() * digits.length)] +
            letters[Math.floor(Math.random() * letters.length)] +
            letters[Math.floor(Math.random() * letters.length)] +
            digits[Math.floor(Math.random() * digits.length)] +
            digits[Math.floor(Math.random() * digits.length)] +
            digits[Math.floor(Math.random() * digits.length)]
        );
    };

    let referralCode;
    let isUnique = false;

    while (!isUnique) {
        referralCode = generateCode();
        const existingCode = await User.findOne({ referral_code: referralCode });
        if (!existingCode) {
            isUnique = true;
        }
    }

    return referralCode;
};

// Session-based referral validation
const validateReferralCode = async (req, res) => {
    try {
        const { referral_code } = req.body;

        if (!referral_code) {
            return res.status(400).json({ error: "Referral code is required", success: false });
        }

        // Check if referral code exists
        const referrer = await User.findOne({ referral_code });
        if (!referrer) {
            return res.status(400).json({ error: "Invalid referral code", success: false });
        }

        // If valid, return success (and optionally referrer details)
        res.status(200).json({
            success: true,
            message: "Referral code is valid",
            referrer: { user_name: referrer.user_name } // Optional: Show who referred them
        });

    } catch (error) {
        res.status(500).json({ error: error.message, success: false });
    }
};
  
// Register Account
const registerAccount = async (req, res) => {
    try {
        const { email, password, user_name, referral_code } = req.body;

        const validUsername = /^[a-zA-Z0-9_]+$/;

    if (!validUsername.test(user_name)) {
        return res.status(400).json({
            error: 'Username can only contain letters, numbers, and underscores (_). No spaces, dots, dashes, or special characters allowed.',
            success: false
        });
    }


        // Validate required fields
        const requiredKeys = ['user_name', 'email', 'password'];
        let unavailableKeys = [];
        requiredKeys.forEach(key => {
            if (!req.body[key]) {
                unavailableKeys.push(key);
            }
        });

        if (unavailableKeys.length > 0) {
            throw new Error(`Please provide all required keys '${unavailableKeys.join(', ')}'`);
        }

        req.body.email = req.body.email.toLowerCase();

        // Check if user already exists
        const existingUser = await User.findOne({ email });
        if (existingUser) {
            return res.status(400).json({ error: 'User with this email already exists', success: false });
        }

        const existingUserName = await User.findOne({ user_name });
        if (existingUserName) {
            return res.status(400).json({ error: 'Username already exists', success: false });
        }

        // Validate password
        if (password.length < 6) {
            throw new Error('Please input a stronger password with at least 6 characters');
        }

        const userCount = await User.countDocuments();
        let referrer = null;

        if (userCount > 0) {
            if (!referral_code) {
                return res.status(400).json({ error: 'Referral code is required for registration', success: false });
            }

            referrer = await User.findOne({ referral_code });
            if (!referrer) {
                return res.status(400).json({ error: 'Invalid referral code', success: false });
            }
        }

        // Hash password
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        // Generate user's own referral code
        let uniqueReferralCode;
        while (true) {
            uniqueReferralCode = await generateReferralCode();
            const existingCode = await User.findOne({ referral_code: uniqueReferralCode });
            if (!existingCode) break;
        }

        // Create user but mark as unverified
        const newUser = await User.create({
            user_name,
            email,
            password: hashedPassword,
            referral_code: uniqueReferralCode,
            referred_by: referrer?._id || null, // Now mandatory
            isVerified: false,
        });

        await referralsModel.create({
            userId: newUser._id,
            referralCode: uniqueReferralCode,
        });       

        // Reward the referrer
        if (referrer) {
            await PointService.addPoints(referrer._id, 50, 'referral');
            referrer.referralCount += 1;
            await referrer.save();
        }
        // Generate OTP
        const otp = generateOTP();
        const otpExpiration = Date.now() + 10 * 60 * 1000;

        await Otp.create({
            userId: newUser._id,
            otp,
            otpType: 'register',
            expiresAt: otpExpiration,
        });

        // Send OTP email (same as before)
        const mailOptions = {
            from: {
                name: "KOOKIE TEAM",
                address: process.env.ADMIN_EMAIL,
            },
            to: email,
            subject: 'Verify Your Email - OTP Confirmation',
            html: `
            <div style="font-family: Arial, sans-serif; padding: 20px; border: 1px solid #ddd; border-radius: 8px; max-width: 500px; margin: auto;">
                <h2 style="color: #333; text-align: center;">🔐 Email Verification</h2>
                <p>Hello ${user_name},</p>
                <p>Thank you for signing up! To complete your registration, please use the OTP below to verify your email address:</p>
                <h3 style="text-align: center; font-size: 24px; background: #f3f3f3; padding: 10px; border-radius: 5px; display: inline-block;">
                    ${otp}
                </h3>
                <p>This OTP will expire in <strong>10 minutes</strong>. If you didn't request this, please ignore this email.</p>
                <p>Best regards,</p>
                <p><strong>KOOKIE TEAM</strong></p>
            </div>
        `,
        };

        try {
            const info = await transporter.sendMail(mailOptions);
            console.log("OTP Email sent: " + info.response);
        } catch (error) {
            console.error("Failed to send OTP email:", error);
        }

        // Respond with success
        res.status(201).json({ 
            message: 'User registered successfully. Please verify your email.', 
            success: true 
        });
    } catch (error) {
        console.error(error);
        res.status(400).json({ error: error.message, success: false });
    }
};

// Verify Register OTP
const verifyRegOTP = async (req, res) => {
    try {
        const { otp } = req.body;

        if (!otp) {
            return res.status(400).json({ error: 'OTP is required', success: false });
        }

        // // Find user by OTP
        // const user = await User.findOne({ otp });

        // if (!user) {
        //     return res.status(400).json({ error: 'Invalid OTP', success: false });
        // }

        const otpEntry = await Otp.findOne({ otp, otpType: 'register' });
        // console.log('OTP Entry:', otpEntry);

        if (!otpEntry) {
            return res.status(400).json({ error: 'Invalid OTP', success: false });
        }

          // Check if OTP is expired
          if (otpEntry.expiresAt < new Date()) {
            return res.status(400).json({ error: 'OTP has expired', success: false });
        }

        // Find the user associated with OTP
        const user = await User.findById(otpEntry.userId);
        // console.log('User:', user); // Debugging

        if (!user) {
            return res.status(400).json({ error: 'User not found', success: false });
        }

        // Mark user as verified
        user.isVerified = true;

        // Remove OTP entry after verification
        await Otp.deleteOne({ _id: otpEntry._id });

        // Ensure Kookie Points are initialized
        if (!user.kookiePoints) {
            user.kookiePoints = 0;
        }
        await userDashboardModel.create({ userId: user._id });
        await user.save();

        res.json({ message: 'Email verified successfully', kookie_wallet: user.kookie_wallet, success: true });
    } catch (error) {
        console.error(error);
        res.status(400).json({ error: error.message, success: false });
    }
};

// Resent Register OTP
const resendOTP = async (req, res) => {
    try {
        const { email } = req.body;

        if (!email) {
            return res.status(400).json({ error: 'Email is required', success: false });
        }
        
        // Find user by email
        const user = await User.findOne({ email });

        if (!user) {
            return res.status(400).json({ error: 'User not found', success: false });
        }

        if (user.isVerified) {
            return res.status(400).json({ error: 'User is already verified', success: false });
        }

        const currentTime = Date.now();

        // Check if the user has requested an OTP within the last 30 seconds
        if (user.otpLastRequested && currentTime - user.otpLastRequested < 30 * 1000) {
            const waitTime = Math.ceil((30 * 1000 - (currentTime - user.otpLastRequested)) / 1000);
            return res.status(429).json({ 
                error: `Please wait ${waitTime} seconds before requesting a new OTP.`,
                success: false 
            });
        }

        // Generate new OTP
        const otp = generateOTP();
        const otpExpiration = Date.now() + 10 * 60 * 1000;

        // Remove old OTPs for registration
        await Otp.deleteMany({ userId: user._id, otpType: 'register' });


        // Save new OTP
        await Otp.create({
            userId: user._id,
            otp,
            otpType: 'register',
            expiresAt: otpExpiration,
        });

        const mailOptions = {
            from: {
                name: "KOOKIE TEAM",
                address: process.env.ADMIN_EMAIL,
            },
            to: email,
            subject: 'Resend OTP - Verify Your Email',
            html: `
                <div style="font-family: Arial, sans-serif; padding: 20px; border: 1px solid #ddd; border-radius: 8px; max-width: 500px; margin: auto;">
                    <h2 style="color: #333; text-align: center;">🔐 Resend OTP</h2>
                    <p>Hello ${user.user_name || "User"},</p>
                    <p>Your new OTP for verification is:</p>
                    <h3 style="text-align: center; font-size: 24px; background: #f3f3f3; padding: 10px; border-radius: 5px; display: inline-block;">
                        ${otp}
                    </h3>
                    <p>This OTP will expire in <strong>10 minutes</strong>. If you didn’t request this, please ignore this email.</p>
                    <p>Best regards,</p>
                    <p><strong>KOOKIE TEAM</strong></p>
                </div>
            `,
        };
        
        // Send OTP email
        try {
            await transporter.sendMail(mailOptions);
            res.status(200).json({ message: "OTP resent successfully", success: true });
        } catch (error) {
            console.error("Failed to send OTP email:", error);
            res.status(500).json({ error: "Failed to resend OTP", success: false });
        }
    } catch (error) {
        console.error(error);
        res.status(400).json({ error: error.message, success: false });
    }
};

// Login
const loginAccount = async (req, res) => {
    try {
        const { email, password } = req.body;

        // Find user
        const user = await User.findOne({ email });
        if (!user) {
            return res.status(400).json({ error: 'Invalid email or password', success: false });
        }

        if (!user.isVerified) {
            return res.status(403).json({ error: 'Please verify your email before logging in', success: false });
        }

        // Check password
        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(400).json({ error: 'Invalid email or password', success: false });
        }

        // Generate OTP
        const otp = generateOTP();
        const otpExpiration = new Date(Date.now() + 10 * 60 * 1000); // 10 min expiry

        // Store OTP in Otp collection
        await Otp.create({ userId: user._id, otp, otpType: 'login', expiresAt: otpExpiration });

        // Send OTP email
        const mailOptions = {
            from: { name: 'KOOKIE TEAM', address: process.env.ADMIN_EMAIL },
            to: email,
            subject: 'Login Verification - OTP Confirmation',
            html: `
            <div style="font-family: Arial, sans-serif; padding: 20px; border: 1px solid #ddd; border-radius: 8px; max-width: 500px; margin: auto;">
                <h2 style="color: #333; text-align: center;">🔐 Login Verification</h2>
                <p>Hello ${user.user_name || "User"},</p>
                <p>Use the OTP below to complete your login:</p>
                <h3 style="text-align: center; font-size: 24px; background: #f3f3f3; padding: 10px; border-radius: 5px; display: inline-block;">${otp}</h3>
                <p>This OTP will expire in <strong>10 minutes</strong>. If you didn’t request this, please ignore this email.</p>
                <p>Best regards,</p>
                <p><strong>KOOKIE TEAM</strong></p>
            </div>`
        };
        await transporter.sendMail(mailOptions);

        res.json({ message: 'OTP sent to your email. Please verify to continue.', success: true });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Internal server error', success: false });
    }
};

// Verify Login OTP
const verifyLoginOTP = async (req, res) => {
    try {
        const { otp } = req.body; // Only receiving OTP

        // console.log("🔹 verifyLoginOTP function called");
        // console.log("Received OTP:", otp);

        // Find the OTP entry
        const otpEntry = await Otp.findOne({ otp: otp.toString(), otpType: 'login' });

        // console.log("🔹 OTP Entry from DB:", otpEntry);

        if (!otpEntry) {
            // console.log("OTP not found in DB!");
            return res.status(400).json({ error: 'Invalid OTP', success: false });
        }

        // Find the user associated with this OTP
        const user = await User.findById(otpEntry.userId);
        // console.log("🔹 User from DB:", user);

        if (!user || user.isSuspended === true) {
            if (!user) {
                return res.status(401).json({ error: "Invalid OTP", success: false });
            }
            return res.status(403).json({ error: "User account is suspended", success: false });
        }

        // Check expiration
        if (new Date() > new Date(otpEntry.expiresAt)) {
            return res.status(400).json({ error: 'OTP has expired', success: false });
        }

        // Clear OTP after successful verification
        await Otp.deleteOne({ _id: otpEntry._id });

        // Generate JWT Token
        const token = jwt.sign(
            { userId: user._id, email: user.email, user_name: user.user_name, user_type: user.user_type },
            process.env.JWT_SECRET,
            { expiresIn: '1h' }
        );

        //Return login success with permissions if Admin or Not
        return res.status(200).json({
            message: "Login successful",
            token,
            user: {
                id: user._id,
                email: user.email,
                name: user.name,
                user_type: user.user_type,
                permissions: user.user_type === "Admin" ? user.permissions : [],
            },
            success: true,
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Internal server error', success: false });
    }
};

// Resend Login OTP
const resendLoginOTP = async (req, res) => {
    try {
        const { email } = req.body;
        
        // Find user
        const user = await User.findOne({ email });
        if (!user) {
            return res.status(400).json({ error: 'User not found', success: false });
        }

        // Generate new OTP
        const otp = generateOTP();
        const otpExpiration = new Date(Date.now() + 10 * 60 * 1000);

        // Update or create OTP entry
        await Otp.findOneAndUpdate(
            { userId: user._id, otpType: 'login' },
            { otp, expiresAt: otpExpiration },
            { upsert: true, new: true }
        );

        // Send new OTP email
        const mailOptions = {
            from: { name: 'KOOKIE TEAM', address: process.env.ADMIN_EMAIL },
            to: email,
            subject: 'Resent Login OTP',
            html: `
            <div style="font-family: Arial, sans-serif; padding: 20px; border: 1px solid #ddd; border-radius: 8px; max-width: 500px; margin: auto;">
                <h2 style="color: #333; text-align: center;">🔐 Resent Login OTP</h2>
                <p>Hello ${user.user_name || "User"},</p>
                <p>Here is your new OTP for login:</p>
                <h3 style="text-align: center; font-size: 24px; background: #f3f3f3; padding: 10px; border-radius: 5px; display: inline-block;">${otp}</h3>
                <p>This OTP will expire in <strong>10 minutes</strong>.</p>
                <p>Best regards,</p>
                <p><strong>KOOKIE TEAM</strong></p>
            </div>`
        };
        await transporter.sendMail(mailOptions);

        res.json({ message: 'New OTP sent to your email.', success: true });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Internal server error', success: false });
    }
};

const logout = async (req, res) => {
    try {
        // console.log("User trying to logout:", req.user); // Check if user exists

        if (!req.user) {
            return res.status(401).json({ message: 'Not authorized' });
        }

        const token = req.headers.authorization?.split(' ')[1];
        blacklist.add(token); // Add to token blacklist

        res.status(200).json({ message: 'Logout successful' });
    } catch (error) {
        console.error('Logout error:', error.message);
        res.status(500).json({ message: 'Server error' });
    }
};

// Send OTP for Password Reset
const sendResetOtp = async (req, res) => {
    try {
        const { email } = req.body;
        if (!email) {
            return res.status(400).json({ error: "Email is required", success: false });
        }

        // Find user by email
        const user = await User.findOne({ email });
        if (!user) {
            return res.status(404).json({ error: "User not found", success: false });
        }

        // Generate OTP
        const otp = generateOTP();
        const otpExpiration = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes expiration

        // Store OTP in the database
        await Otp.create({
            userId: user._id,
            otp,
            otpType: "forgot_password",
            expiresAt: otpExpiration,
        });

        // Email content
        const mailOptions = {
            from: { name: "KOOKIE TEAM", address: process.env.ADMIN_EMAIL },
            to: email,
            subject: "Password Reset OTP - Kookie",
            html: `
                <div style="font-family: Arial, sans-serif; padding: 20px; border: 1px solid #ddd; border-radius: 8px; max-width: 500px; margin: auto;">
                    <h2 style="color: #333; text-align: center;">🔒 Password Reset OTP</h2>
                    <p>Hello ${user.user_name || "User"},</p>
                    <p>Use the OTP below to reset your password. This OTP is valid for 10 minutes:</p>
                    <h2 style="text-align: center; font-size: 24px; color: #007bff;">${otp}</h2>
                    <p>If you did not request this, please ignore this email.</p>
                    <p>Best regards,</p>
                    <p><strong>KOOKIE TEAM</strong></p>
                </div>
            `,
        };
        const resetPassword = async (req, res) => {
            try {
                const { email } = req.body;
                if (!email) {
                    return res.status(400).json({ error: "Email is required", success: false });
                }
        
                // Find user by email
                const user = await User.findOne({ email });
                if (!user) {
                    return res.status(404).json({ error: "User not found", success: false });
                }
        
                // Generate reset token
                const token = generateRandom();
                user.resetToken = token;
                user.resetExpires = Date.now() + 3600000; // 1 hour expiration
        
                await user.save();
        
                // Email content
                const mailOptions = {
                    from: { name: "KOOKIE TEAM", address: process.env.ADMIN_EMAIL },
                    to: email,
                    subject: "Password Reset Link - Kookie",
                    html: `
                        <div style="font-family: Arial, sans-serif; padding: 20px; border: 1px solid #ddd; border-radius: 8px; max-width: 500px; margin: auto;">
                            <h2 style="color: #333; text-align: center;">🔒 Password Reset Request</h2>
                            <p>Hello ${user.user_name || "User"},</p>
                            <p>You requested to reset your password. Click the button below to reset it:</p>
                            <p style="text-align: center;">
                                <a href="${process.env.localhostUrl}/auth/update/${token}" 
                                    style="display: inline-block; padding: 10px 20px; font-size: 16px; color: #fff; background-color: #007bff; text-decoration: none; border-radius: 5px;">
                                    Reset Password
                                </a>
                            </p>
                            <p>If you did not request this, please ignore this email.</p>
                            <p>Best regards,</p>
                            <p><strong>KOOKIE TEAM</strong></p>
                        </div>
                    `,
                };
        
                // Send email
                await transporter.sendMail(mailOptions);
                return res.status(200).json({ message: "Mail sent successfully", success: true });
        
            } catch (error) {
                console.error("Error in resetPassword:", error);
                return res.status(500).json({ error: "Internal Server Error", success: false });
            }
        };
        
        const updatePassword = async (req, res) =>{
            try{
                const {password, confirm} = req.body;
        
                if(!password || !confirm){
                    return res.status(400).json({error: 'Password And Confirm Password Are Required'})
                }
                if(password !== confirm){
                    return res.status(400).json({error: 'Password do Not Match'})
                }
                const user = await User.findOne({
                    resetToken: req.params.token,
                    resetExpires: {$gte: Date.now()}
                });
                if(!user){
                    return res.status(400).json({error: 'Password Reset Token Is Invalid Or As Expired'})
                };
                user.password = password;
                const salt = await bcrypt.genSalt(10);
                const hash = await bcrypt.hash(password, salt);
                user.password = hash
        
                user.resetToken = undefined;
                user.resetExpires = undefined;
        
                await user.save();
                return res.status(200).json({msg: 'Password Successfully Reset'})
        
            } catch (error){
                console.error(error)
                res.status(500).json({error: 'Internal Server Error'})
            }
        }
        // Send email
        await transporter.sendMail(mailOptions);
        return res.status(200).json({ message: "OTP sent successfully", success: true });

    } catch (error) {
        console.error("Error in sendResetOtp:", error);
        return res.status(500).json({ error: "Internal Server Error", success: false });
    }
};

// Verify OTP
const verifyPassOtp = async (req, res) => {
    try {
        const { otp } = req.body; // Receiving only OTP

        // console.log("🔹 verifyPassOtp function called");
        // console.log("Received OTP:", otp);

        // Find the OTP entry
        const otpEntry = await Otp.findOne({ otp: otp.toString(), otpType: 'forgot_password' });

        // console.log("🔹 OTP Entry from DB:", otpEntry);

        if (!otpEntry) {
            // console.log("❌ OTP not found in DB!");
            return res.status(400).json({ error: "Invalid OTP", success: false });
        }

        // Find the user associated with this OTP
        const user = await User.findById(otpEntry.userId);
        // console.log("🔹 User from DB:", user);

        if (!user) {
            return res.status(400).json({ error: "Invalid OTP", success: false });
        }

        // Check OTP expiration
        if (new Date() > new Date(otpEntry.expiresAt)) {
            return res.status(400).json({ error: "OTP has expired", success: false });
        }

        // Clear OTP after successful verification
        await Otp.deleteOne({ _id: otpEntry._id });

        // OTP verified, allow password reset
        return res.status(200).json({
            message: "OTP verified successfully",
            success: true,
            userId: user._id
        });

    } catch (error) {
        console.error("❌ Error in verifyPassOtp:", error);
        return res.status(500).json({ error: "Internal Server Error", success: false });
    }
};

const resendResetOtp = async (req, res) => {
    try {
        const { email } = req.body;
        if (!email) {
            return res.status(400).json({ error: "Email is required", success: false });
        }

        // Find user by email
        const user = await User.findOne({ email });
        if (!user) {
            return res.status(404).json({ error: "User not found", success: false });
        }

        // Generate a new OTP
        const newOtp = generateOTP();
        const otpExpiration = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes expiration

        // Delete any existing OTPs for the user
        await Otp.deleteMany({ userId: user._id, otpType: "forgot_password" });

        // Store new OTP in the database
        await Otp.create({
            userId: user._id,
            otp: newOtp,
            otpType: "forgot_password",
            expiresAt: otpExpiration,
        });

        // Email content
        const mailOptions = {
            from: { name: "KOOKIE TEAM", address: process.env.ADMIN_EMAIL },
            to: email,
            subject: "Resend OTP - Password Reset",
            html: `
                <div style="font-family: Arial, sans-serif; padding: 20px; border: 1px solid #ddd; border-radius: 8px; max-width: 500px; margin: auto;">
                    <h2 style="color: #333; text-align: center;">🔒 Password Reset OTP</h2>
                    <p>Hello ${user.user_name || "User"},</p>
                    <p>Your new OTP for password reset is:</p>
                    <h2 style="text-align: center; font-size: 24px; color: #007bff;">${newOtp}</h2>
                    <p>This OTP is valid for 10 minutes. If you did not request this, please ignore this email.</p>
                    <p>Best regards,</p>
                    <p><strong>KOOKIE TEAM</strong></p>
                </div>
            `,
        };

        // Send email
        await transporter.sendMail(mailOptions);
        return res.status(200).json({ message: "OTP resent successfully", success: true });

    } catch (error) {
        console.error("Error in resendResetOtp:", error);
        return res.status(500).json({ error: "Internal Server Error", success: false });
    }
};

const resetPassword = async (req, res) => {
    try {
        const { userId, newPassword } = req.body;
        if (!userId || !newPassword) {
            return res.status(400).json({ error: "User ID and new password are required", success: false });
        }

        // Find user by ID
        const user = await User.findById(userId);
        if (!user) {
            return res.status(404).json({ error: "User not found", success: false });
        }

        // Hash the new password
        const hashedPassword = await bcrypt.hash(newPassword, 10);

        // Update user's password
        user.password = hashedPassword;
        await user.save();

        // Remove OTP records after password reset
        await Otp.deleteMany({ userId: user._id, otpType: "forgot_password" });

        return res.status(200).json({ message: "Password reset successfully", success: true });

    } catch (error) {
        console.error("Error in resetPassword:", error);
        return res.status(500).json({ error: "Internal Server Error", success: false });
    }
};

// Get referral code
const getReferralCode = async (req, res) => {
    const { userId } = req.params;
    try {
      const user = await User.findById(userId);
      if (!user) throw new Error('User not found');
      res.json({ referralCode: user.referral_code });
    } catch (error) {
      res.status(400).json({ error: error.message });
    }
};
  
// Get number of people referred
const getReferralCount = async (req, res) => {
    const { userId } = req.params;
    try {
      const referralRecord = await Referrals.findOne({ userId });
      if (!referralRecord) throw new Error('Referral record not found');
      res.json({ referralCount: referralRecord.currentReferrals });
    } catch (error) {
      res.status(400).json({ error: error.message });
    }
};

// Create or update Admin
const createOrUpdateAdmin = async (req, res) => {
    try {
        const { email, user_name, permissions } = req.body;

        if (!email || !permissions || !Array.isArray(permissions)) {
            return res.status(400).json({ message: "Invalid input", success: false });
        }

        let user = await User.findOne({ email });

        if (user) {
            // Promote existing user to Admin
            user.user_type = "Admin";
            user.user_name = user_name || user.user_name; // Optional update
            user.permissions = permissions;
            await user.save();

            return res.status(200).json({ message: "User promoted to Admin with permissions", success: true });
        }

        // Create new Admin if user does not exist
        const newAdmin = new User({
            email,
            user_name,
            user_type: "Admin",
            permissions,
        });

        await newAdmin.save();
        return res.status(201).json({ message: "Admin created with permissions", success: true });

    } catch (error) {
        return res.status(500).json({ message: error.message, success: false });
    }
};

module.exports = {
    registerAccount,
    loginAccount,
    logout,
    verifyRegOTP,
    resendOTP,
    resetPassword,
    sendResetOtp,
    verifyLoginOTP,
    resendLoginOTP,
    verifyPassOtp,
    resendResetOtp,
    getReferralCode,
    getReferralCount,
    createOrUpdateAdmin,
    validateReferralCode
}