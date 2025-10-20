const User = require('../model/user');
const Transaction = require('../model/transaction');
const ICODetails = require('../model/ICODetails');
const presaleRank = require('../model/preSaleRank');
const rankTiers = require('../middleware/rankUtilis');

// Utility to calculate progress
const getRankProgress = (userDepositTotal, currentRankName) => {
    const currentIndex = rankTiers.findIndex(r => r.name === currentRankName);
    const nextRank = rankTiers[currentIndex + 1];
    if (!nextRank) return 100;
    const progress = (userDepositTotal / nextRank.minDeposit) * 100;
    return Math.min(Math.round(progress), 100);
};

const getNextRank = (currentRankName) => {
    const currentIndex = rankTiers.findIndex(r => r.name === currentRankName);
    return rankTiers[currentIndex + 1]?.name || null;
  };

const buyTokens = async (req, res) => {
    try {
        const { wallet_address, amount, network, txHash } = req.body;

        if (!wallet_address || !amount || !network || !txHash) {
            return res.status(400).json({ message: 'Missing fields' });
        }

        if (amount < 0) {
            return res.status(400).json({ message: 'Amount must be a positive number' });
        }

        const icoDetails = await ICODetails.findOne().sort({ updatedAt: -1 });
        if (!icoDetails) {
            return res.status(500).json({ message: 'ICO data not found' });
        }

        const { conversionRate } = icoDetails;
        const baseTokens = amount * conversionRate;

        // Find or create user
        let user = await User.findOne({ wallet: wallet_address });
        if (!user) {
            user = await User.create({ wallet: wallet_address, tokensOwned: 0 });
        }

        // Get or create presale rank
        let rank = await presaleRank.findOne({ userId: user._id });
        if (!rank) {
            rank = await presaleRank.create({ userId: user._id });
        }

        // Update rank based on total stats
        rank.totalDeposited += amount;
        const rankUpdateResult = rank.updateRankAndBonuses();
        await rank.save();

        // Apply deposit bonus
        const depositBonusPercent = rank.depositBonus;
        const bonusTokens = baseTokens * (depositBonusPercent / 100);
        const totalTokens = baseTokens + bonusTokens;

        // Update user token balance
        user.tokensOwned += totalTokens;
        await user.save();

        // Handle referral bonus
        if (rank.referredBy) {
            const referrerRank = await presaleRank.findOne({ userId: rank.referredBy });
            if (referrerRank) {
                const referralBonusPercent = referrerRank.referralBonus;
                const referralTokens = baseTokens * (referralBonusPercent / 100);

                const referrer = await User.findById(rank.referredBy);
                if (referrer) {
                    referrer.tokensOwned += referralTokens;
                    await referrer.save();

                    referrerRank.referralEarnings += referralTokens;
                    referrerRank.referralCount += 1;
                    await referrerRank.save();
                }
            }
        }

        // Save transaction
        const txn = await Transaction.create({
            userId: user._id,
            txHash,
            wallet: wallet_address,
            type: 'token',
            amount,
            amountTokens: totalTokens,
            conversionRate,
            network,
            maker: rank.presaleRank, // your custom rank label
            status: 'completed'
        });

        // Update ICO stats
        icoDetails.usdtRaised += amount;
        icoDetails.tokensSold += totalTokens;
        await icoDetails.save();

        // Update rank progress
        // Calculate progress and return it
        const progress = getRankProgress(user.totalDeposit, user.presaleRank);
        const nextRank = getNextRank(user.presaleRank);

        res.status(200).json({
            message: 'Purchase successful',
            tokensReceived: totalTokens,
            bonusTokens,
            transactionId: txn._id,
            currentRank: rank.presaleRank,
            maker: nextRank,
            rankProgress: progress,
            txHash: txn.txHash,
        });

    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
};

module.exports = {
    buyTokens,
    getRankProgress,
    getNextRank
};
