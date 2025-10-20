require("dotenv").config();
const TelegramBot = require("node-telegram-bot-api");
const crypto = require("crypto");
const User = require("./model/user.js");

// ✅ Initialize the Telegram bot
const bot = new TelegramBot(process.env.TELEGRAM_BOT_TOKEN, { polling: true });

console.log("🤖 Telegram Bot is running...");

// ✅ Utility: Generate a secure token
function generateSecureToken(length = 8) {
  return crypto.randomBytes(length).toString("hex").slice(0, length);
}

// ✅ Generate & assign token to user (used in backend route)
async function assignTelegramTokenToUser(userId) {
  const token = generateSecureToken(8);
  const expires = Date.now() + 1000 * 60 * 10; // 10 minutes

  const user = await User.findById(userId);
  if (!user) throw new Error("User not found");

  user.telegramLinkToken = token;
  user.telegramLinkTokenExpires = new Date(expires);
  await user.save();

  return token;
}

// ✅ Handle polling errors
bot.on("polling_error", (err) => console.error("Polling error:", err.message));

// ✅ Handle /start <token> to link Telegram ID
bot.onText(/\/start (.+)/, async (msg, match) => {
  const chatId = msg.chat.id;
  const telegram_id = msg.from.id;
  const token = match[1].trim();

  try {
    const user = await User.findOne({ telegramLinkToken: token });

    if (!user) {
      return bot.sendMessage(chatId, "❌ Invalid or expired token.");
    }

    if (user.telegramLinkTokenExpires && user.telegramLinkTokenExpires < Date.now()) {
      return bot.sendMessage(chatId, "⚠️ Token has expired. Please request a new one.");
    }

    user.telegram_id = telegram_id;
    user.socialMedia.telegram = true;
    user.telegramLinkToken = null;
    user.telegramLinkTokenExpires = null;
    await user.save();

    bot.sendMessage(chatId, `✅ Telegram linked to your Kookie account (${user.user_name})!`);
    bot.sendMessage(chatId, process.env.TELEGRAM_GROUP_LINK);

    console.log(`🔗 Telegram ID ${telegram_id} linked to ${user.user_name}`);
  } catch (error) {
    console.error("❌ /start token error:", error.message);
    bot.sendMessage(chatId, "⚠️ Something went wrong. Please try again.");
  }
});

// ✅ When new member joins the Telegram group
bot.on("new_chat_members", async (msg) => {
  const chatId = msg.chat.id;
  const newMembers = msg.new_chat_members;

  for (const member of newMembers) {
    const telegram_id = member.id;
    const user_name = member.username || member.first_name || "User";

    console.log(`👤 ${user_name} joined the group (Telegram ID: ${telegram_id})`);

    try {
      const user = await User.findOne({ user_name });

      if (!user) {
        console.log(`⚠️ ${user_name} not found in database.`);
        return bot.sendMessage(
          chatId,
          `Hi ${user_name}, please register on the platform to start earning Kookie points.`
        );
      }

      user.telegram_id = telegram_id;
      user.kookiePoints += 60;

      if (!user.socialMedia?.telegram) {
        user.socialMedia.telegram = true;
      }

      await user.save();

      console.log(`✅ ${user.user_name} awarded 60 Kookie points`);
      bot.sendMessage(chatId, `🎉 Welcome, ${user.user_name}! You've earned 60 Kookie points! 🍪`);
    } catch (error) {
      console.error(`❌ Error handling ${user_name}:`, error.message);
      bot.sendMessage(chatId, `⚠️ Something went wrong for ${user_name}.`);
    }
  }
});

// ✅ When user leaves the group
bot.on("left_chat_member", async (msg) => {
  const member = msg.left_chat_member;
  const user_name = member.username || member.first_name || "User";

  try {
    const user = await User.findOne({ user_name });

    if (!user) {
      console.log(`⚠️ ${user_name} left, but not in DB.`);
      return;
    }

    if (user.socialMedia?.telegram) {
      user.kookiePoints = Math.max(user.kookiePoints - 60, 0);
      user.socialMedia.telegram = false;
      await user.save();

      console.log(`🚪 ${user_name} left. 60 points removed.`);
    }
  } catch (error) {
    console.error(`❌ Error handling user leave (${user_name}):`, error.message);
  }
});

// ✅ Export both the bot instance and helper
module.exports = {
  bot,
  assignTelegramTokenToUser,
};
