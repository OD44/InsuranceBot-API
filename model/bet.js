const mongoose = require("mongoose");
const {Schema, model} = mongoose;

const BetSchema = new Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  level: { type: String, enum: ["easy", "medium", "hard", "extreme"], required: true },
  betAmount: { type: Number, required: true },
  result: { type: String, enum: ["win", "lose"], required: true },
  multiplier: { type: Number, required: true },
  wonAmount: { type: Number, default: 0 },
  timestamp: { type: Date, default: Date.now },
});

const betModel = model('Bet', BetSchema);

module.exports = betModel;
