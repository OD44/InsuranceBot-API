const mongoose = require('mongoose');
const { Schema, model } = mongoose;

const leaderboardSchema = new Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  rank: {
    type: Number,
    required: true,
    default: 0,
  },
  totalPoints: {
    type: Number,
    required: true,
    default: 0,
  },
  status: {
    type: String,
  },
  country: {
    type: String,
  },
  wallet_address:{
    type:String
  },
}, { timestamps: true });

const leaderboardModel = model('Leaderboard', leaderboardSchema);
module.exports = leaderboardModel;
