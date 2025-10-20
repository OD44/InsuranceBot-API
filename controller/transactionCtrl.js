const Transaction = require('../model/transaction');
// Get all transactions (with optional filters)
const getAllTransactions = async (req, res) => {
    try {
        const userId = req.user?.userId; // From auth middleware

        if (!userId) {
            return res.status(401).json({
                message: "Unauthorized: No token provided",
                success: false
            });
        }

        // Optional filters (but not userId from query)
        const { transaction_type, status } = req.query;

        const filters = { userId }; // force only current user's transactions
        if (transaction_type) filters.transaction_type = transaction_type;
        if (status) filters.status = status;

        const transactions = await Transaction.find(filters)
            .sort({ timestamp: -1 });

        res.status(200).json({
            success: true,
            message: "Your transactions fetched successfully",
            transactions,
        });
    } catch (error) {
        res.status(500).json({
            message: `Error fetching transactions: ${error.message}`,
            success: false
        });
    }
};

// Get a single transaction by ID
const getSingleTransaction = async (req, res) => {
    try {
        const userId = req.user?.userId; // From decoded JWT token
        const transactionId = req.params.id;

        if (!userId) {
            return res.status(401).json({ message: "Unauthorized", success: false });
        }

        const transaction = await Transaction.findOne({
            _id: transactionId,
            userId: userId,
        });

        if (!transaction) {
            return res.status(404).json({ message: "Transaction not found", success: false });
        }

        res.status(200).json({
            message: "Transaction fetched successfully",
            transaction,
            success: true
        });

    } catch (error) {
        res.status(500).json({ message: `Error: ${error.message}`, success: false });
    }
};

module.exports = {
    getAllTransactions,
    getSingleTransaction,
}; 


