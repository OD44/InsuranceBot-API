const { Item } = require('../model/shop');
const User = require('../model/user');
const Transaction = require('../model/transaction');
const Notification = require('../model/notification');
const Mission = require('../model/mission');
const csv = require('csv-parser');
const fs = require('fs');
const { Parser } = require('json2csv');
const Whitelist = require('../model/whiteList');

// Suspend a user account
const suspendUser = async (req, res) => {
    try {
        const { userId } = req.params;

        // Ensure the userId is a valid MongoDB ObjectId
        if (!userId || !userId.match(/^[0-9a-fA-F]{24}$/)) {
            return res.status(400).json({ message: 'Invalid user ID' });
        }

        // Update user suspension status
        const user = await User.findByIdAndUpdate(
            userId,
            { isSuspended: true },
            { new: true, runValidators: true }
        );

        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        res.status(200).json({ message: 'User suspended successfully', user });
    } catch (error) {
        console.error("Error suspending user:", error);
        res.status(500).json({ message: 'Server error', error: error.message || error });
    }
};

// Unsuspend a user account
const unsuspendUser = async (req, res) => {
    try {
        const { userId } = req.params;

        // Validate userId as a valid MongoDB ObjectId
        if (!userId || !userId.match(/^[0-9a-fA-F]{24}$/)) {
            return res.status(400).json({ message: 'Invalid user ID' });
        }

        // Update user's suspension status
        const user = await User.findByIdAndUpdate(
            userId,
            { isSuspended: false },
            { new: true, runValidators: true }
        );

        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        res.status(200).json({ message: 'User unsuspended successfully', user });
    } catch (error) {
        console.error("Error unsuspending user:", error);
        res.status(500).json({ message: 'Server error', error: error.message || error });
    }
};

// Delete a user account
const deleteUser = async (req, res) => {
    try {
        const { userId } = req.params;

        // Validate if ID is a valid MongoDB ObjectId
        if (!userId || !userId.match(/^[0-9a-fA-F]{24}$/)) {
            return res.status(400).json({ message: 'Invalid user ID' });
        }

        // Find and delete user
        const user = await User.findByIdAndDelete(userId);

        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        res.status(200).json({ message: 'User deleted successfully' });
    } catch (error) {
        console.error("Error deleting user:", error);
        res.status(500).json({ message: 'Server error', error: error.message || error });
    }
};

// Adjust item price
const adjustPrice = async (req, res) => {
    try {
        const { id } = req.params;
        const { newPrice } = req.body;
        const item = await Item.findByIdAndUpdate(id, { price: newPrice }, { new: true });
        if (!item) return res.status(404).json({ message: 'Item not found' });
        res.status(200).json({ message: 'Price updated successfully', item });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error });
    }
};

// Add new item
const addItem = async (req, res) => {
  try {
    const { name, price, description, category, stock, isDigital, deliveryDetails } = req.body;
    const discount = Number(req.body.discount);

    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ success: false, error: "No files uploaded" });
    }

    if (price < 0) return res.status(400).json({ error: 'Price cannot be negative' });
    if (discount < 0 || discount > 100) return res.status(400).json({ error: 'Discount must be between 0 and 100' });

    // Build image URLs
    const baseUrl = process.env.BASE_URL || `${req.protocol}://${req.get('host')}`;
    const imageUrls = req.files.map(file => `${baseUrl}/${file.path.replace(/\\/g, '/')}`);

    const newItem = new Item({
      name,
      price,
      description,
      category: isDigital ? 'Digital' : 'Physical',
      stock,
      isDigital,
      deliveryDetails,
      discount: !isNaN(discount) && discount !== undefined ? Number(discount) : 0,
      images: imageUrls,
    });

    await newItem.save();

    res.status(201).json({ message: 'Item added successfully', newItem });
  } catch (error) {
    console.error("Error:", error);
    res.status(500).json({ message: 'Server error', error: error.message || error });
  }
};

// Delete item
const deleteItem = async (req, res) => {
    try {
        const { id } = req.params;
        const item = await Item.findByIdAndDelete(id);
        if (!item) return res.status(404).json({ message: 'Item not found' });
        res.status(200).json({ message: 'Item deleted successfully' });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error });
    }
};

// Fetch all users with their details
const fetchUsers = async (req, res) => {
    try {
        const users = await User.find({user_type: 'User'})
            .select('user_name email wallet_address kookiePoints referralCount referral_code referred_by');

        const usersWithDetails = await Promise.all(users.map(async (user) => {
            // Fetch transactions for user
            const transactions = await Transaction.find({ userId: user._id }).sort({ timestamp: -1 });

            // Fetch user who referred this user
            const referredBy = user.referred_by
                ? await User.findById(user.referred_by).select('user_name email referral_code')
                : null;

            // Fetch users this user referred
            const referredUsers = await User.find({ referred_by: user._id }).select('user_name email');

            return {
                ...user.toObject(),
                referredBy,      // who referred this user
                referredUsers,   // who this user referred
                transactions     // user's transaction history
            };
        }));

        res.status(200).json({
            message: "Users with referrals and transactions fetched successfully",
            users: usersWithDetails,
            success: true
        });

    } catch (error) {
        console.error("Admin fetch users error:", error);
        res.status(500).json({ message: 'Server error', error, success: false });
    }
};

const sendNotification = async (req, res) => {
    try {
        const { title, message, recipients } = req.body;

        let users = [];

        if (recipients === 'all') {
            users = await User.find({});
        } else if (Array.isArray(recipients)) {
            users = await User.find({ _id: { $in: recipients } });
        } else {
            return res.status(400).json({ message: 'Invalid recipients format' });
        }

        const notifications = users.map(user => ({
            userId: user._id,
            title,
            message
        }));

        await Notification.insertMany(notifications);

        res.json({ message: 'Notifications sent and stored successfully' });
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
};

const getAdminProfile = async (req, res) => {
  try {
      const userId = req.user.userId || req.user._id;
      const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (user.user_type !== 'Admin' && user.user_type !== 'Master') {
      return res.status(403).json({
        message: 'Access denied',
        reason: `user_type is ${user.user_type}`,
      });
    }

    return res.status(200).json({
      user: {
        id: user._id,
        email: user.email,
        name: user.name,
        user_type: user.user_type,
        permissions: user.user_type === 'Admin' ? user.permissions : 'all',
      },
    });

  } catch (error) {
    console.error("Error in getAdminProfile:", error);
    res.status(500).json({ message: error.message });
  }
};

const fetchReferrals = async (req, res) => {
    try {
        const user = await User.findById(req.user._id).select('user_type');

        if (!user || !['Admin', 'Master'].includes(user.user_type)) {
            return res.status(403).json({ message: 'Access denied. Admins only.', success: false });
        }

        const referrals = await User.find({ referred_by: user._id }).select('user_name email referral_code createdAt');

        return res.status(200).json({
            success: true,
            message: referrals.length ? 'Referrals fetched successfully' : 'No referrals found',
            referrals,
        });
    } catch (error) {
        console.error("Error fetching referrals:", error);
        return res.status(500).json({ message: 'Server error', error: error.message, success: false });
    }
};

const createMission = async (req, res) => {
    try {
        const { key, name, description, category, points, isRepeatable } = req.body;

        const existing = await Mission.findOne({ key });
        if (existing) {
            return res.status(400).json({ success: false, message: "Mission with this key already exists." });
        }

        const mission = new Mission({
            key,
            name,
            description,
            category,
            points,
            isRepeatable
        });

        await mission.save();

        res.status(201).json({ success: true, message: "Mission created successfully", mission });
    } catch (error) {
        console.error("Error creating mission:", error);
        res.status(500).json({ success: false, message: "Internal server error" });
    }
};

const addToWhitelist = async (req, res) => {
    const { walletAddress } = req.body;

    // Validate wallet address format (basic regex check)
    const walletRegex = /^0x[a-fA-F0-9]{40}$/;
    if (!walletRegex.test(walletAddress)) {
        return res.status(400).json({ message: "Invalid wallet address format" });
    }

    try {
        // Check if the wallet is already whitelisted
        const existingEntry = await Whitelist.findOne({ walletAddress });
        if (existingEntry) {
            return res.status(400).json({ message: "Wallet address already whitelisted" });
        }

        // Create new whitelist entry
        const newEntry = new Whitelist({
            walletAddress,
            addedByUser: req.user._id // Assuming req.user._id contains the ID of the admin adding the entry
        });

        await newEntry.save();
        res.status(201).json({ message: "Wallet added to whitelist successfully", entry: newEntry });
    } catch (err) {
        res.status(500).json({ message: "Server error", error: err.message });
    }
};

const removeFromWhitelist = async (req, res) => {
    const { walletAddress } = req.params;

    // Validate wallet address format (basic regex check)
    const walletRegex = /^0x[a-fA-F0-9]{40}$/;
    if (!walletRegex.test(walletAddress)) {
        return res.status(400).json({ message: "Invalid wallet address format" });
    }

    try {
        // Find and delete the whitelist entry
        const result = await Whitelist.deleteOne({ walletAddress });
        if (result.deletedCount === 0) {
            return res.status(404).json({ message: "Wallet address not found in whitelist" });
        }

        res.json({ message: "Wallet address removed from whitelist successfully" });
    } catch (err) {
        res.status(500).json({ message: "Server error", error: err.message });
    }
};

const editWhitelistEntry = async (req, res) => {
    const { walletAddress } = req.params;
    const { newWalletAddress } = req.body;

    // Validate wallet address format (basic regex check)
    const walletRegex = /^0x[a-fA-F0-9]{40}$/;
    if (!walletRegex.test(walletAddress) || !walletRegex.test(newWalletAddress)) {
        return res.status(400).json({ message: "Invalid wallet address format" });
    }

    try {
        // Find the existing whitelist entry
        const entry = await Whitelist.findOne({ walletAddress });
        if (!entry) {
            return res.status(404).json({ message: "Wallet address not found in whitelist" });
        }

        // Update the wallet address
        entry.walletAddress = newWalletAddress;
        await entry.save();

        res.json({ message: "Whitelist entry updated successfully", entry });
    } catch (err) {
        res.status(500).json({ message: "Server error", error: err.message });
    }
};

const uploadCsv = async (req, res) => {
    if (!req.file) {
        return res.status(400).json({ message: "No file uploaded" });
    }

    const filePath = req.file.path;
    const results = [];

    fs.createReadStream(filePath)
        .pipe(csv())
        .on('data', (data) => {
            // Validate wallet address format
            const walletRegex = /^0x[a-fA-F0-9]{40}$/;
            if (!walletRegex.test(data.walletAddress)) {
                return res.status(400).json({ message: `Invalid wallet address format in row: ${JSON.stringify(data)}` });
            }
            results.push(data);
        })
        .on('end', async () => {
            try {
                // Insert all valid entries into the whitelist
                const whitelistEntries = results.map(entry => ({
                    walletAddress: entry.walletAddress,
                    addedByUser: req.user._id // Assuming req.user._id contains the ID of the admin uploading the CSV
                }));

                await Whitelist.insertMany(whitelistEntries);
                res.status(201).json({ message: "Whitelist entries added successfully", entries: whitelistEntries });
            } catch (err) {
                res.status(500).json({ message: "Error saving to database", error: err.message });
            }
        })
        .on('error', (err) => {
            res.status(500).json({ message: "Error reading CSV file", error: err.message });
        });
};

const downloadTransactions = async (req, res) => {
    try {
        const transactions = await Transaction.find({}).sort({ timestamp: -1 });

        if (transactions.length === 0) {
            return res.status(404).json({ message: 'No transactions found' });
        }

        // Convert transactions to CSV format
        const fields = ['userId', 'itemId', 'amount', 'timestamp', 'status' , 'transactionId', 'date'];
        const opts = { fields };
        const parser = new Parser(opts);
        const csvData = parser.parse(transactions);

        // Set headers for file download
        res.setHeader('Content-disposition', 'attachment; filename=transactions.csv');
        res.setHeader('Content-Type', 'text/csv');

        // Send CSV data
        res.status(200).send(csvData);
    } catch (error) {
        console.error("Error downloading transactions:", error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};
  


module.exports = {
    suspendUser,
    unsuspendUser,
    deleteUser,
    adjustPrice,
    addItem,
    deleteItem,
    fetchUsers,
    sendNotification,
    getAdminProfile,
    fetchReferrals,
    createMission,
    addToWhitelist,
    removeFromWhitelist,
    editWhitelistEntry,
    uploadCsv,
    downloadTransactions

};
