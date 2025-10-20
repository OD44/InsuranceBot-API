const mongoose = require('mongoose');
const { Schema, model } = mongoose;

const transactionSchema = new Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    transaction_type: { type: String, enum: ["kookie points", "fiat", "Token"], required: true },
    description: { type: String, enum: ["swap", "bet", "checkout", "daily bonus", "q&amission", "social mission"], required: true },
    amount: { type: Number, required: true },
    status: { type: String, enum: ["pending", "successful", "unsuccesful"], default: "pending" },
    balanceAfter: { type: Number, required: true },
    txHash: { type: String, required: false,unique: true },
    conversionRate: { type: Number },
    network: { type: String,},
    wallet: { type: String},
    maker: { type: String},
    timestamp: { type: Date, default: Date.now },
})

const transactionModel = model('Transaction', transactionSchema);
module.exports = transactionModel;
