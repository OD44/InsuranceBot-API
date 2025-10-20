// models/Coupon.js
const mongoose = require('mongoose');

const couponSchema = new mongoose.Schema({
    code: { type: String, unique: true },
    discount: { type: Number, required: true }, // percentage or fixed
    isPercentage: { type: Boolean, default: true },
    products: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Item' }], // applicable products
    expiresAt: { type: Date }, // optional expiry
    usageLimit: { type: Number, default: 1 }, // times a coupon can be used
    usedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }]
}, { timestamps: true });

module.exports = mongoose.model('Coupon', couponSchema);
