const mongoose = require('mongoose');

const presaleSchema = new mongoose.Schema({
  roundNumber: { type: Number, required: true },
  tokenPriceUSD: { type: Number, required: true },
  tokenPriceETH: { type: Number, required: true },
  minBuyETH: { type: Number, required: true },
  tokensAvailable: { type: Number, required: true },
  tokensSold: { type: Number, default: 0 },
  isActive: { type: Boolean, default: false },
  startDate: Date,
  endDate: Date,
  eligibleWallets: [
    {
      walletAddress: { type: String, required: true },
      isBlocked: { type: Boolean, default: false }
    }
  ],
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });

module.exports = mongoose.model('Presale', presaleSchema);
