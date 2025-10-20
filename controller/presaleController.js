const Presale = require('../model/tokensale');
// Get active round details for users
// This function retrieves the active presale round from the database and returns its details in the response.
// If no active round is found, it returns a 404 error with a message indicating that there is no active round.
// If an error occurs, it returns a 500 status code with the error message.
// It is intended for users to check the current presale round details.
const getActiveRound = async (req, res) => {
    try {
        const round = await Presale.findOne({ isActive: true });
        if (!round) {
            return res.status(404).json({ success: false, message: 'No active round' });
        }

        res.status(200).json({ success: true, data: round });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// Check if user wallet is eligible
// This function checks if a user's wallet address is eligible for the presale round. It takes the wallet address from the request body and checks it against the eligible wallets in the active round.
// If the wallet is found and not blocked, it returns a success message. If the wallet is not found or is blocked, it returns an error message.
// If an error occurs, it returns a 500 status code with the error message.
// It is intended for users to check their eligibility before participating in the presale.
const isWalletEligible = async (req, res) => {
    const { walletAddress } = req.body;
    try {
        const activeRound = await Presale.findOne({ isActive: true });

        const wallet = activeRound?.eligibleWallets.find(w => w.walletAddress === walletAddress);

        if (!wallet) {
            return res.status(403).json({ success: false, message: 'Wallet not eligible' });
        }

        if (wallet.isBlocked) {
            return res.status(403).json({ success: false, message: 'Wallet is blocked' });
        }

        res.status(200).json({ success: true, message: 'Wallet is eligible' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
}

// 1. Create a new presale round (Admin only)
// This function creates a new presale round in the database. It takes the round details from the request body and saves it to the database.
// It also sets the createdBy field to the user who created the round. If an error occurs, it returns a 500 status code with the error message.
// It is intended for admin users only.
const createPresaleRound = async (req, res) => {
    try {
        const {
            roundNumber,
            tokenPriceUSD,
            tokenPriceETH,
            minBuyETH,
            tokensAvailable,
            startDate,
            endDate,
            eligibleWallets = []
        } = req.body;

        // Convert array of strings to array of objects if needed
        const formattedWallets = eligibleWallets.map(entry => {
            if (typeof entry === 'string') {
                return { walletAddress: entry };
            }
            return entry; // assume it's already an object
        });

        const newRound = new Presale({
            roundNumber,
            tokenPriceUSD,
            tokenPriceETH,
            minBuyETH,
            tokensAvailable,
            startDate,
            endDate,
            eligibleWallets: formattedWallets,
            createdBy: req.user.userId
        });

        await newRound.save();
        res.status(201).json({ success: true, data: newRound });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// 2. Get all presale rounds(Admin only)
// This function retrieves all presale rounds from the database and sorts them by round number in ascending order.
// It returns the list of rounds in the response. If an error occurs, it returns a 500 status code with the error message.
// It is intended for admin users only. 
const getPresaleRounds = async (req, res) => {
    try {
        const rounds = await Presale.find().sort({ roundNumber: 1 });
        res.status(200).json({ success: true, data: rounds });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// 3. Set one round as active(Admin only)
// This function sets the specified round as active and deactivates all others.
// It updates the isActive field of the specified round to true and all others to false.
// It also returns the updated round details.
// If the round is not found, it returns a 404 error.
const setActiveRound = async (req, res) => {
    try {
        const { roundId } = req.params;

        await Presale.updateMany({}, { $set: { isActive: false } });

        const updated = await Presale.findByIdAndUpdate(
            roundId,
            { isActive: true },
            { new: true }
        );

        res.status(200).json({ success: true, data: updated });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// 4. Add wallet address to eligible list(Admin only)
// This function adds a wallet address to the eligible wallets list for a specific presale round.
// It checks if the wallet already exists in the list and if not, adds it.
const addWallet = async (req, res) => {
    try {
        const { roundId, walletAddress } = req.body;

        const round = await Presale.findById(roundId);
        if (!round) return res.status(404).json({ success: false, message: 'Presale round not found' });

        const exists = round.eligibleWallets.some(w => w.walletAddress === walletAddress);
        if (exists) {
            return res.status(400).json({ success: false, message: 'Wallet already exists' });
        }

        round.eligibleWallets.push({ walletAddress });
        await round.save();

        res.status(200).json({ success: true, message: 'Wallet added', data: round });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// 5. Block a wallet address(Admin only)
// This function blocks a wallet address in the eligible wallets list for a specific presale round.
// It checks if the wallet already exists in the list and if not, adds it with a blocked status.
// If it exists, it updates the blocked status to true.
const blockWallet = async (req, res) => {
    try {
        const { roundId, walletAddress } = req.body;

        const round = await Presale.findById(roundId);
        if (!round) return res.status(404).json({ success: false, message: 'Presale round not found' });

        const wallet = round.eligibleWallets.find(w => w.walletAddress === walletAddress);
        if (wallet) {
            wallet.isBlocked = true;
        } else {
            round.eligibleWallets.push({ walletAddress, isBlocked: true });
        }

        await round.save();
        res.status(200).json({ success: true, message: 'Wallet blocked', data: round });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// 6. Delete a wallet from round(Admin only)
// This function deletes a wallet address from the eligible wallets list for a specific presale round.
// It checks if the wallet exists in the list and if so, removes it.
// If it doesn't exist, it returns a message indicating that the wallet was not found.
const deleteWallet = async (req, res) => {
    try {
        const { roundId, walletAddress } = req.body;

        const updated = await Presale.findByIdAndUpdate(roundId, {
            $pull: { eligibleWallets: { walletAddress } }
        }, { new: true });

        res.status(200).json({ success: true, message: 'Wallet deleted', data: updated });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};



module.exports = {
    getActiveRound,
    isWalletEligible,
    createPresaleRound,
    getPresaleRounds,
    setActiveRound,
    addWallet,
    blockWallet,
    deleteWallet
};