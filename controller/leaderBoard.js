const LeaderBoard = require('../model/leaderboard');

const getLeaderboard = async (req, res) => {
  try {
    const { country, username, type, limit } = req.query;
    let query = {};
    let sortOrder = -1; // Default: highest points first

    // 🔹 Filter by country (case-insensitive)
    if (country) {
      query.country = { $regex: new RegExp(country, 'i') };
    }

    // 🔹 Filter by username (case-insensitive)
    if (username) {
      // Need to filter by user’s username via populate
      const userFilter = { user_name: { $regex: new RegExp(username, 'i') } };
      const users = await mongoose.model('User').find(userFilter).select('_id');
      const userIds = users.map(user => user._id);
      query.userId = { $in: userIds };
    }

    // 🔹 Filter by Rank Type (Top or Low)
    // type = 'low' => ascending by totalPoints
    if (type === 'low') {
      sortOrder = 1;
    }

    // 🔹 Query the leaderboard
    let leaderboardQuery = LeaderBoard.find(query)
      .populate('userId', 'user_name profile_picture country') // include country if available in User
      .sort({ totalPoints: sortOrder });

    // 🔹 Apply limit if valid
    if (limit && !isNaN(limit)) {
      leaderboardQuery = leaderboardQuery.limit(parseInt(limit));
    }

    const leaderboard = await leaderboardQuery.exec();

    if (!leaderboard.length) {
      return res.status(404).json({ message: 'No leaderboard data found' });
    }

    // ✅ Return leaderboard data
    res.status(200).json({
      success: true,
      totalResults: leaderboard.length,
      leaderboard,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

module.exports = { getLeaderboard };
