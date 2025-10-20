const mongoose = require('mongoose');

const icoDetailsSchema = new mongoose.Schema({
    isLive: {
        type: Boolean,
        default: false,
    },
    usdtRaised: {
        type: Number,
        default: 0,
    },
    tokensSold: {
        type: Number,
        default: 0,
    },
    conversionRate: {
        type: Number,
        default: 198.932, // Default: 1 USDT = 198.932 DOGE INU
    },
    dexPrice: {
        type: Number,
        default: 0.0100,
    },
    predictionPrice: {
        type: Number,
        default: 0.0150,
    },
    currentPrice: {
        type: Number,
        default: 0.005027,
    },
    minDeposit: {
        type: Number,
        default: 249,
    },
    networksAccepted: {
        type: [String],
        default: ['BTC', 'ETH', 'USDT', 'BNB', 'SOL'],
    },
}, { timestamps: true });

module.exports = mongoose.model('ICODetails', icoDetailsSchema);
