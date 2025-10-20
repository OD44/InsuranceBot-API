const mongoose = require("mongoose");

const missionSchema = new mongoose.Schema({
    key: { type: String, unique: true, required: true }, // e.g., "4hour"
    name: { type: String, required: true },              // e.g., "Claim 4-Hour Bonus"
    description: String,
    category: { type: String, enum: ['Welcome', 'Daily', 'Social', 'Referral', 'Q&A'] },
    points: { type: Number, default: 0 },
    isRepeatable: { type: Boolean, default: false },
}, { timestamps: true });

const Mission = mongoose.model("Mission", missionSchema);
module.exports = Mission;
