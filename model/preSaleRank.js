const mongoose = require('mongoose');
const { Schema } = mongoose;

const presaleRank = new Schema({
  userId: { 
    type: Schema.Types.ObjectId, 
    ref: 'User', 
    required: true 
  },
  presaleRank: { 
    type: String, 
    enum: ['Hamster', 'Shrimp', 'Crab', 'Octopus', 'Squid' , 'Fish', 'Shark', 'Whale', 'Kraken', 'Titan'], 
    default: 'Hamster' 
  },
  depositBonus: {
    type: Number,
    default: 1 // 1% bonus for Hamster rank
  },
  referralCode: {
    type: String,
    unique: true,
    sparse: true
  },
  referredBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  referralBonus: {
    type: Number,
    default: 2 // 2% bonus for Hamster rank
  },
  referralCount: {
    type: Number,
    default: 0
  },
  referralEarnings: {
    type: Number,
    default: 0
  },
  totalDeposited: {
    type: Number,
    default: 0
  },
  totalWithdrawn: {
    type: Number,
    default: 0
  },
  totalTransactions: {
    type: Number,
    default: 0
  },
  
}, { 
  timestamps: true,
  toJSON: { virtuals: true } 
});

//Update rank based on achievements (deposits, referrals, tokens)
presaleRank.methods.updateRankAndBonuses = function () {
  const ranks = [
    {
      name: 'Hamster',
      depositBonus: 1,
      referralBonus: 2,
      requirements: { minDeposit: 0, minReferrals: 0, minTokens: 0 }
    },
    {
      name: 'Shrimp',
      depositBonus: 2,
      referralBonus: 3,
      requirements: { minDeposit: 100, minReferrals: 1, minTokens: 1000 }
    },
    {
      name: 'Fish',
      depositBonus: 3,
      referralBonus: 4,
      requirements: { minDeposit: 500, minReferrals: 3, minTokens: 5000 }
    },
    {
      name: 'Turtle',
      depositBonus: 4,
      referralBonus: 5,
      requirements: { minDeposit: 1000, minReferrals: 5, minTokens: 10000 }
    },
    {
      name: 'Crab',
      depositBonus: 5,
      referralBonus: 6,
      requirements: { minDeposit: 2500, minReferrals: 10, minTokens: 25000 }
    },
    {
      name: 'Octopus',
      depositBonus: 6,
      referralBonus: 7,
      requirements: { minDeposit: 5000, minReferrals: 20, minTokens: 50000 }
    },
    {
      name: 'Dolphin',
      depositBonus: 7,
      referralBonus: 8,
      requirements: { minDeposit: 10000, minReferrals: 50, minTokens: 100000 }
    },
    {
      name: 'Shark',
      depositBonus: 8,
      referralBonus: 9,
      requirements: { minDeposit: 25000, minReferrals: 100, minTokens: 250000 }
    },
    {
      name: 'Whale',
      depositBonus: 9,
      referralBonus: 10,
      requirements: { minDeposit: 50000, minReferrals: 200, minTokens: 500000 }
    },
    {
      name: 'Kraken',
      depositBonus: 10,
      referralBonus: 12,
      requirements: { minDeposit: 100000, minReferrals: 500, minTokens: 1000000 }
    }
  ];

  // Find the highest rank the user qualifies for
  let newRank = ranks[0]; // Default to Hamster

  for (let i = ranks.length - 1; i >= 0; i--) {
    const rank = ranks[i];
    const meetsRequirements =
      this.totalDeposited >= rank.requirements.minDeposit &&
      this.referralCount >= rank.requirements.minReferrals &&
      this.tokenBalance >= rank.requirements.minTokens;

    if (meetsRequirements) {
      newRank = rank;
      break;
    }
  }

  // Update rank and bonuses
  const oldRank = this.currentRank;
  this.currentRank = newRank.name;
  this.depositBonus = newRank.depositBonus;
  this.referralBonus = newRank.referralBonus;

  // Log rank change
  if (oldRank !== newRank.name) {
    console.log(`User ${this.username} promoted from ${oldRank} to ${newRank.name}!`);
    console.log(`New bonuses: ${newRank.depositBonus}% deposit, ${newRank.referralBonus}% referral`);
  }

  return {
    rankChanged: oldRank !== newRank.name,
    oldRank: oldRank,
    newRank: newRank.name,
    newBonuses: {
      deposit: newRank.depositBonus,
      referral: newRank.referralBonus
    }
  };
};

// Method to check if user qualifies for rank upgrade
presaleRank.methods.checkRankUpgrade = function () {
  const currentRankData = this.updateRankAndBonuses();
  return currentRankData;
};

// Method to get requirements for next rank
presaleRank.methods.getNextRankRequirements = function () {
  const ranks = [
    { name: 'Hamster', requirements: { minDeposit: 0, minReferrals: 0, minTokens: 0 } },
    { name: 'Shrimp', requirements: { minDeposit: 100, minReferrals: 1, minTokens: 1000 } },
    { name: 'Fish', requirements: { minDeposit: 500, minReferrals: 3, minTokens: 5000 } },
    { name: 'Turtle', requirements: { minDeposit: 1000, minReferrals: 5, minTokens: 10000 } },
    { name: 'Crab', requirements: { minDeposit: 2500, minReferrals: 10, minTokens: 25000 } },
    { name: 'Octopus', requirements: { minDeposit: 5000, minReferrals: 20, minTokens: 50000 } },
    { name: 'Dolphin', requirements: { minDeposit: 10000, minReferrals: 50, minTokens: 100000 } },
    { name: 'Shark', requirements: { minDeposit: 25000, minReferrals: 100, minTokens: 250000 } },
    { name: 'Whale', requirements: { minDeposit: 50000, minReferrals: 200, minTokens: 500000 } },
    { name: 'Kraken', requirements: { minDeposit: 100000, minReferrals: 500, minTokens: 1000000 } }
  ];

  const currentRankIndex = ranks.findIndex(rank => rank.name === this.currentRank);
  const nextRank = currentRankIndex < ranks.length - 1 ? ranks[currentRankIndex + 1] : null;

  if (!nextRank) return null;

  return {
    nextRank: nextRank.name,
    requirements: {
      depositNeeded: Math.max(0, nextRank.requirements.minDeposit - this.totalDeposited),
      referralsNeeded: Math.max(0, nextRank.requirements.minReferrals - this.referralCount),
      tokensNeeded: Math.max(0, nextRank.requirements.minTokens - this.tokenBalance)
    }
  };
};



module.exports = mongoose.model('presaleRank', presaleRank);