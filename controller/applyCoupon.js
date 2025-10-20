const Coupon = require('../models/Coupon');
const Item = require('../models/Item');

const applyCoupon = async (req, res) => {
    try {
        const { code, userId, itemId } = req.body;

        const coupon = await Coupon.findOne({ code });
        if (!coupon) return res.status(404).json({ message: "Invalid coupon" });

        // Check expiry
        if (coupon.expiresAt && coupon.expiresAt < new Date()) {
            return res.status(400).json({ message: "Coupon expired" });
        }

        // Check if user has used this
        if (coupon.usedBy.includes(userId)) {
            return res.status(400).json({ message: "You have already used this coupon" });
        }

        // Check product validity
        if (!coupon.products.some(p => p.toString() === itemId)) {
            return res.status(400).json({ message: "Coupon not valid for this item" });
        }

        const item = await Item.findById(itemId);
        if (!item) return res.status(404).json({ message: "Item not found" });

        let discountedPrice;
        if (coupon.isPercentage) {
            discountedPrice = item.price - (item.price * coupon.discount / 100);
        } else {
            discountedPrice = item.price - coupon.discount;
        }

        res.status(200).json({ 
            message: "Coupon applied",
            originalPrice: item.price,
            discountedPrice,
            discount: coupon.discount,
            isPercentage: coupon.isPercentage
        });

    } catch (error) {
        res.status(500).json({ message: "Server error", error });
    }
};
