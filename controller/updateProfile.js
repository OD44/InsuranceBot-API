const Notification = require("../model/notification");
const referralsModel = require("../model/referral");
const User = require("../model/user");
const mongoose = require('mongoose');
const PointService = require("../middleware/pointService");

const updateProfile = async (req, res) => {
    try {
        console.log("Authenticated User:", req.user); // Debugging log

        const userId = req.user?.userId; // Get authenticated user ID
        if (!userId) {
            return res.status(401).json({ error: "User not authenticated", success: false });
        }

        const { user_name, country } = req.body;

        // Find existing profile
        const existingProfile = await User.findById(userId);
        console.log("Existing Profile:", existingProfile); // Debugging log

        if (!existingProfile) {
            return res.status(404).json({ error: "Profile Not Found", success: false });
        }

        if(User.isSuspended === true) {
            // Check if user is suspended   
            return res.status(403).json({ error: "User is suspended", success: false });
        }

        // Update user profile
        existingProfile.user_name = user_name || existingProfile.user_name;
        existingProfile.country = country || existingProfile.country;

        await existingProfile.save();

        return res.status(200).json({
            msg: "Profile Updated Successfully",
            success: true,
            updatedProfile: existingProfile,
        });
    } catch (error) {
        console.error("Error updating profile:", error);
        return res.status(500).json({ error: "Server Error", success: false });
    }
};

const getUserInfo = async (req, res) => {
    try {
        const userId = req.user?.userId;  // Get user ID from request params

        // Find user and exclude sensitive fields
        const user = await User.findById(userId).select("-password -otp -otpExpiration -resetToken -resetExpires");

        if (!user) {
            return res.status(404).json({ success: false, error: "User not found" });
        }

        const referralRecord = await referralsModel.findOne({ userId });
        const referralCode = user.referral_code;
        res.status(200).json({
            success: true,
            message: "User profile retrieved successfully",
            user: {
                id: user._id,
                user_name: user.user_name,
                email: user.email,
                profile_picture: user.profile_picture,
                profile_banner: user.profile_banner,
                bio: user.bio,
                mobile_number: user.mobile_number,
                referralCode,
                referred_by: user.referred_by,
                referralCount: user.referralCount,
                kookiePoints: user.kookiePoints || 0,
                kookiePointExp: user.kookiePointExp || 0,
                currentTier: user.currentTier,
                leaderboardRank: user.leaderboardRank,
                user_type: user.user_type,
                country: user.country,
                wallet_Address: user.wallet_Address,
                isVerified: user.isVerified,
                createdAt: user.createdAt,
                totalGamesPlayed: user.totalGamesPlayed || 0,
                totalWins: user.totalWins || 0,
                totalLosses: user.totalLosses || 0,
            }
        });
    } catch (error) {
        console.error("Error fetching user info:", error);
        return res.status(500).json({ success: false, error: "Server Error" });
    }
};

// Get user tier information
const getTier = async (req, res) => {
    try {
        const userId = req.user?.userId;  // Get user ID from request params

        // Find user and exclude sensitive fields
        const user = await User.findById(userId).select("-password -otp -otpExpiration -resetToken -resetExpires");

        if (!user) {
            return res.status(404).json({ success: false, error: "User not found" });
        }
        const tierInfo = await PointService.getTierInfo(req.user.userId);
        res.json(tierInfo);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
};

// Get user notifications
const getUserNotifications = async (req, res) => {
    try {
        const userId = req.user.userId;

        const notifications = await Notification.find({ userId }).sort({ createdAt: -1 });

        res.json({ success: true, data: notifications });
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
};

// Mark a notification as read
const markAsRead = async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.user.userId;

        const updatedNotification = await Notification.findOneAndUpdate(
            { _id:id, userId },
            { status: 'read' },
            { new: true }
        );

        if (!updatedNotification) {
            return res.status(404).json({ message: 'Notification not found' });
        }

        res.json({ success: true, data: updatedNotification });
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
};




module.exports = {
    updateProfile,
    getUserInfo,
    getTier,
    getUserNotifications,
    markAsRead,
}