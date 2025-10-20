const mongoose = require('mongoose');
const { Schema, model } = mongoose;

const referralsSchema = new Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    referralCode: {
      type: String,
      required: true,
      unique: true,
    },
    bonusMultiplier: {
      type: Number,
      default: 1.5,
    },
    nextBonus: {
      type: Number,
      default: 250,
    },
    milestones: [
      {
        referrals: {
          type: Number,
          required: true,
        },
        multiplier: {
          type: Number,
          required: true,
        },
      },
    ],
  },
  { timestamps: true }
);

const referralsModel = model('Referrals', referralsSchema);
module.exports = referralsModel;
