const User = require("../model/user");
const LoginLog = require("../model/login");
const Transaction = require("../model/transaction");
const PointService = require("../middleware/pointService");
const UserDashboard = require("../model/userDashboard");


// Function to award welcome back points
async function claimDailyBonus(userId) {
    try {
        // Log the incoming userId
        console.log("Claiming bonus for userId:", userId);

        if (!userId) {
            return("userId is required but missing");
        }

        // Get current date in YYYY-MM-DD format
        const today = new Date().toISOString().split("T")[0];

        // Check if the user has already logged in today
        const loginLog = await LoginLog.findOne({ userId });
        console.log("LoginLog found:", loginLog);

        if (loginLog && loginLog.lastLoginDate.toISOString().split("T")[0] === today) {
            return { message: "Welcome back! You've already received today's bonus.", success: false };
        }

        // Award Kookie points
        await PointService.addPoints(userId, 10, 'daily');
        const user = await User.findById(userId);

        if (!user) {
            return(`User with ID ${userId} not found`);
        }

        // Update last login date
        const updateLog = await LoginLog.updateOne(
            { userId },
            { $set: { lastLoginDate: new Date() } },
            { upsert: true }
        );

        console.log("LoginLog update result:", updateLog);

        // Save the transaction
        const transaction = new Transaction({
            userId: user._id,
            transaction_type: "kookie points",
            description: "daily bonus",
            amount: 10,
            status: "successful",
            balanceAfter: user.kookiePoints,
            timestamp: new Date(),
        });

        await transaction.save();
        console.log("Transaction saved:", transaction);

        // ✅ Update mission progress in userDashboard
                  await UserDashboard.findOneAndUpdate(
                      { userId },
                      {
                          $inc: {
                              'missionStats.completed': 1,
                              'missionStats.totalPointsEarned': 10
                          }
                      },
                      { upsert: true } // create document if it doesn't exist
                  );

        return {
            message: "Welcome back! +10 Kookie Points awarded.",
            success: true,
            userKookiePoints: user.kookiePoints,
        };
    } catch (error) {
        console.error("Error awarding welcome back points:", error);
        return { message: `Internal server error: ${error.message}`, success: false };
    }
}

// Claim welcome point
const claimPoints = async (req, res) => {
  // Check if the body is received correctly
  console.log("Request body:", req.body);

  const { userId } = req.body;

  // Validate userId
  if (!userId) {
      return res.status(400).json({ success: false, message: "User ID is required in the request body." });
  }

  try {
      const result = await claimDailyBonus(userId);
      return res.status(result.success ? 200 : 400).json(result);
  } catch (error) {
      console.error("Error in claimDailyBonus:", error);
      res.status(500).json({ success: false, message: "Internal Server Error" });
  }
};

// In your point service file
const lastClaims = new Map(); // In-memory store for last claim times

async function claim4HourBonus(userId) {
    try {
        console.log("Claiming 4-hour bonus for userId:", userId);

        if (!userId) {
            throw new Error("userId is required");
        }

        const now = Date.now();
        const fourHours = 4 * 60 * 60 * 1000; // 4 hours in milliseconds

        // Check last claim time
        const lastClaimTime = lastClaims.get(userId) || 0;
        const timeSinceLastClaim = now - lastClaimTime;

        if (timeSinceLastClaim < fourHours) {
            const timeLeft = fourHours - timeSinceLastClaim;
            const hoursLeft = Math.ceil(timeLeft / (60 * 60 * 1000));
            return { 
                message: `Please wait ${hoursLeft} more hour(s) to claim again`,
                success: false,
                canClaimIn: timeLeft
            };
        }

        // Award points (5 points as example)
        await PointService.addPoints(userId, 10, '4hour');
        const user = await User.findById(userId);

        if (!user) {
            throw new Error("User not found");
        }

        // Update last claim time
        lastClaims.set(userId, now);

        // ✅ Update mission progress in userDashboard
                  await UserDashboard.findOneAndUpdate(
                      { userId },
                      {
                          $inc: {
                              'missionStats.completed': 1,
                              'missionStats.totalPointsEarned': 10
                          }
                      },
                      { upsert: true } // create document if it doesn't exist
                  );

        return {
            message: "+5 Kookie Points awarded!",
            success: true,
            pointsAwarded: 5,
            userKookiePoints: user.kookiePoints,
            nextClaimIn: fourHours
        };

    } catch (error) {
        console.error("Error in 4-hour bonus:", error);
        return { 
            message: error.message, 
            success: false 
        };
    }
}

const claim4HourPoints = async (req, res) => {
    const { userId } = req.body;

    if (!userId) {
        return res.status(400).json({
            success: false,
            message: "User ID is required"
        });
    }

    try {
        const result = await claim4HourBonus(userId);
        return res.status(result.success ? 200 : 400).json(result);
    } catch (error) {
        console.error("4-hour claim error:", error);
        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

// Verify Telegram Follow
const verifyTelegramFollow = async (telegramUserId) => {
  const url = `https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/getChatMember?chat_id=${process.env.TELEGRAM_CHAT_ID}&user_id=${telegramUserId}`;
  try {
      const response = await axios.get(url);
      return response.data.result.status !== 'left';
  } catch (error) {
      console.error('Telegram verification failed:', error.message);
      return false;
  }
};

// Verify Discord Follow
const verifyDiscordFollow = async (discordUserId) => {
  const url = `https://discord.com/api/v10/guilds/${process.env.DISCORD_GUILD_ID}/members/${discordUserId}`;
  try {
      const response = await axios.get(url, {
          headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` }
      });
      return response.status === 200;
  } catch (error) {
      console.error('Discord verification failed:', error.message);
      return false;
  }
};

// Verify Twitter Follow
const verifyTwitterFollow = async (twitterUserId) => {
  const url = `https://api.twitter.com/2/users/${twitterUserId}/following`;
  try {
      const response = await axios.get(url, {
          headers: { Authorization: `Bearer ${process.env.TWITTER_BEARER_TOKEN}` }
      });
      const isFollowing = response.data.data.some(follow => follow.id === process.env.TWITTER_ACCOUNT_ID);
      return isFollowing;
  } catch (error) {
      console.error('Twitter verification failed:', error.message);
      return false;
  }
};

// Claim Telegram Points
const claimTelegramPoints = async (req, res) => {
  const { userId, telegramUserId } = req.body;
  if (!userId || !telegramUserId) return res.status(400).json({ message: 'Missing parameters' });
  
  const isFollowing = await verifyTelegramFollow(telegramUserId);
  if (!isFollowing) return res.status(400).json({ message: 'Please follow our Telegram' });

  const user = await PointService.addPoints(userId, 60, 'telegram_follow');
  res.json({ message: '+60 KP for following Telegram!', points: user.kookiePoints });
}

// Claim Discord Points
const claimDiscordPoints = async (req, res) => {
  const { userId, discordUserId } = req.body;
  if (!userId || !discordUserId) return res.status(400).json({ message: 'Missing parameters' });

  const isFollowing = await verifyDiscordFollow(discordUserId);
  if (!isFollowing) return res.status(400).json({ message: 'Please join our Discord server' });

  const user = await PointService.addPoints(userId, 60, 'discord_follow');
  res.json({ message: '+60 KP for following discord!', points: user.kookiePoints });
};

// Claim Twitter Points
const claimTwitterPoints = async (req, res) => {
  const { userId, twitterUserId } = req.body;
  if (!userId || !twitterUserId) return res.status(400).json({ message: 'Missing parameters' });

  const isFollowing = await verifyTwitterFollow(twitterUserId);
  if (!isFollowing) return res.status(400).json({ message: 'Please follow our Twitter' });

   const user = await PointService.addPoints(userId, 60, 'twitter_follow');
   res.json({ message: '+60 KP for following Twitter!', points: user.kookiePoints });
};

const socialMissionVerify = async (req, res) => {
    const { platform, postUrl } = req.body;
    const userId = req.user?.userId; // Get authenticated user ID
    if (!userId) {
        return res.status(401).json({ error: "User not authenticated", success: false });
    }

    try {
        // Simulate verification logic (in a real app, use APIs to verify post existence and content)
        if (!postUrl.includes('kookie')) {
            return res.status(400).json({ 
                message: 'Post does not mention Kookie',
                success: false 
            });
        }

        const user = await User.findById(userId);
        if (!user) {
            return res.status(404).json({ 
                message: 'User not found', 
                success: false 
            });
        }

        // Add points and get updated user
        await PointService.addPoints(userId, 10, 'social_mission');
        const updatedUser = await User.findById(userId);

        res.status(200).json({ 
            message: `Successfully credited 10 KP for ${platform} post!`, 
            newPoints: updatedUser.kookiePoints,
            currentTier: updatedUser.currentTier, // Include tier info in response
            success: true
        });
    } catch (error) {
        res.status(500).json({ 
            error: error.message,
            success: false 
        });
    }
};

// Route to verify social media post and credit user
// const socialMissionVerify = async (req, res) => {
//     const { platform, postUrl } = req.body;
//     const userId = req.user?.userId; // Get authenticated user ID
//     if (!userId) {
//         return res.status(401).json({ error: "User not authenticated", success: false });
//     }

//     try {
//         // Use APIs to verify post existence and content
//         let verificationUrl;
//         if (platform === 'twitter') {
//             verificationUrl = `https://api.twitter.com/2/tweets?ids=${postUrl}`;
//         } else if (platform === 'discord') {
//             verificationUrl = `https://discord.com/api/v10/channels/${postUrl}/messages`;
//         } else if (platform === 'telegram') {
//             verificationUrl = `https://api.telegram.org/bot<YOUR_TELEGRAM_BOT_TOKEN>/getUpdates`;
//         } else {
//             return res.status(400).json({ message: 'Unsupported platform' });
//         }

//         const response = await axios.get(verificationUrl);
//         const postContent = JSON.stringify(response.data);

//         if (!postContent.includes('kookie')) {
//             return res.status(400).json({ message: 'Post does not mention Kookie' });
//         }

//         const user = await User.findById(userId);
//         if (!user) {
//             return res.status(404).json({ message: 'User not found' });
//         }

//         user.kookiePoints += 10;
//         await user.save();

//         res.status(200).json({ message: `Successfully credited 10 KP for ${platform} post!`, newPoints: user.kookiePoints });
//     } catch (error) {
//         res.status(500).json({ error: error.message });
//     }
// };


module.exports = {
    claimPoints,
    claimTelegramPoints,
    claimTwitterPoints,
    claimDiscordPoints,
    socialMissionVerify,
    claim4HourPoints
};
