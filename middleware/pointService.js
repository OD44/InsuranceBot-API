// services/pointService.js
const User = require("../model/user");

class PointService {
    // Add points to both balance and EXP (for earning)
    static async addPoints(userId, amount, source) {
        const user = await User.findById(userId);
        if (!user) throw new Error('User not found');
        
        user.kookiePoints += amount;
        user.kookiePointExp += amount; // Add to EXP for tier ranking
        
        // Update tier
        user.updateTier();
        
        await user.save();
        return user;
    }
    
    // Deduct points from balance only (not from EXP)
    static async deductPoints(userId, amount) {
        const user = await User.findById(userId);
        if (!user) throw new Error('User not found');
        if (user.kookiePoints < amount) throw new Error('Insufficient points');
        
        user.kookiePoints -= amount;
        await user.save();
        return user;
    }
    
    // Get user tier info
    static async getTierInfo(userId) {
        const user = await User.findById(userId);
        if (!user) throw new Error('User not found');
        
        return {
            rank: user.currentTier.rank,
            level: user.currentTier.level,
            exp: user.kookiePointExp,
            pointsBalance: user.kookiePoints,
            nextTier: this.getNextTierInfo(user.kookiePointExp)
        };
    }
    
    // Helper to get next tier info
    static getNextTierInfo(currentExp) {
        if (currentExp >= 21000) return null; // Already at max tier
        
        const tiers = [
            { rank: 'Bronze', level: 1, min: 0, max: 499 },
            { rank: 'Bronze', level: 2, min: 500, max: 999 },
            { rank: 'Bronze', level: 3, min: 1000, max: 1499 },
            { rank: 'Bronze', level: 4, min: 1500, max: 1999 },
            { rank: 'Bronze', level: 5, min: 2000, max: 2499 },
          
            { rank: 'Silver', level: 1, min: 2500, max: 2999 },
            { rank: 'Silver', level: 2, min: 3000, max: 3499 },
            { rank: 'Silver', level: 3, min: 3500, max: 3999 },
            { rank: 'Silver', level: 4, min: 4000, max: 4499 },
            { rank: 'Silver', level: 5, min: 4500, max: 4999 },
          
            { rank: 'Gold', level: 1, min: 5000, max: 5999 },
            { rank: 'Gold', level: 2, min: 6000, max: 6999 },
            { rank: 'Gold', level: 3, min: 7000, max: 7999 },
            { rank: 'Gold', level: 4, min: 8000, max: 8999 },
            { rank: 'Gold', level: 5, min: 9000, max: 9999 },
          
            { rank: 'Platinum', level: 1, min: 10000, max: 10999 },
            { rank: 'Platinum', level: 2, min: 11000, max: 11999 },
            { rank: 'Platinum', level: 3, min: 12000, max: 12999 },
            { rank: 'Platinum', level: 4, min: 13000, max: 13999 },
            { rank: 'Platinum', level: 5, min: 14000, max: 14999 },
          
            { rank: 'Diamond', level: 1, min: 15000, max: 16499 },
            { rank: 'Diamond', level: 2, min: 16500, max: 17999 },
            { rank: 'Diamond', level: 3, min: 18000, max: 19499 },
            { rank: 'Diamond', level: 4, min: 19500, max: 20999 },
            { rank: 'Diamond', level: 5, min: 21000, max: Infinity }
          ];
        
        for (let i = 0; i < tiers.length; i++) {
            if (currentExp < tiers[i].min) {
                return {
                    rank: tiers[i].rank,
                    level: tiers[i].level,
                    requiredExp: tiers[i].min - currentExp
                };
            }
        }
        
        return null;
    }
}

module.exports = PointService;