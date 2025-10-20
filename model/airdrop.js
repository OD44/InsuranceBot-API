const mongoose = require('mongoose');
const { Schema, model } = mongoose;

const airdropSchema = new Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    currentBalance: {
      type: Number,
      required: true,
      default: 0,
    },
    hashRate: {
      type: String, // e.g., "10 GH/s"
      required: true,
      default: "0 GH/s",
    },
    airdrops: [
      {
        title: {
          type: String,
          required: true,
        },
        description: {
          type: String,
        },
        claimableUntil: {
          type: Date,
          required: true,
        },
        status: {
          type: String,
          enum: ["claimed", "unclaimed"],
          default: "unclaimed",
        },
      },
    ],
    claimFrequency: {
      daily: {
        type: Boolean,
        default: true,
      },
      weekly: {
        type: Boolean,
        default: true,
      },
      monthly: {
        type: Boolean,
        default: true,
      },
    },
  },
  { timestamps: true }
);

const airdropModel = model('Airdrop', airdropSchema);
module.exports = airdropModel;
