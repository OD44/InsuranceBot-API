const mongoose = require('mongoose');
const { Schema, model } = mongoose;
const { isEmail, isMobilePhone } = require('validator');

const userSchema = new Schema(
    {
        user_name: {
            type: String,
            unique: true,
            required: [true, 'Please input Your tag name'],
            minlength: [3, 'Your tag name should be at least 3 characters long'],
        },
        telegram_id: {
            type: Number,
            unique: true,
            sparse: true,
          },
          
          telegramLinkToken: {
            type: String,
            default: null,
          },
          
          telegramLinkTokenExpires: {
            type: Date,
            default: null,
          },
          
          telegramRewarded: {
            type: Boolean,
            default: false,
          },
        email: {
            type: String,
            required: true,
            validate: [isEmail, 'Invalid email address'],
            unique: true,
        },
        password: {
            type: String,
            required: [true, 'Please input a password'],
            minlength: [6, 'Your password must be at least 6 characters'],
        },
        profile_picture: {
            type: String,
        },
        profile_banner: {
            type: String,
        },
        bio: {
            type: String,
        },
        mobile_number: {
            type: String,
            validate: {
                validator: (v) => isMobilePhone(v, 'any'), // Accepts all locales
                message: (props) => `${props.value} is not a valid phone number!`,
            },
        },
        referral_code: {
            type: String,
            unique: true,
        },
		referred_by: {
			type: mongoose.Schema.Types.ObjectId,
			ref: 'User',
			required: false,
		},
        kookiePoints: {
            type: Number,
            default: 0, // Ensure default value
        },
        kookiePointExp: {  // New field for tier ranking
            type: Number,
            default: 0,
        },
        currentTier: {  // New field to track current tier
            rank: { type: String, default: 'Bronze' },
            level: { type: Number, default: 1 }
        },
        leaderboardRank: {
            type: String,
            default: 'Unranked',
        },
        presaleRanking: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'presaleRank',
            required: false,
        },
        user_type: {
            type: String,
            enum: ['User', 'Admin', 'Master'],
            default: 'User',
        },
        permissions: {
            type: [String],
            default: [],
          },
		country:{
			type:String
		},
        referralCount: { type: Number, default: 0 },
        walletAddress: {
            type: String,
            unique: true,
            trim: true
        },
        resetToken: String,
        resetExpires: Date,
		otpLastRequested: { type: Date },
        isVerified: {
            type: Boolean,
            default: false,
        },
        isSuspended:{
            type:Boolean,
            default:false
        },
        lastLogin: {
            type: Date,
        },
        socialMedia: {
            twitter: { type: Boolean, default: false }, // Tracks if Twitter was followed
            discord: { type: Boolean, default: false }, // Tracks if Discord was joined
            telegram: { type: Boolean, default: false }, // Tracks if Telegram was joined
        },

    },
    { timestamps: true }
);

// Add method to update tier based on EXP
userSchema.methods.updateTier = function() {
    const exp = this.kookiePointExp;
    
    if (exp >= 21000) {
        this.currentTier = { rank: 'Diamond', level: 5 };
    } else if (exp >= 19500) {
        this.currentTier = { rank: 'Diamond', level: 4 };
    } else if (exp >= 18000) {
        this.currentTier = { rank: 'Diamond', level: 3 };
    } else if (exp >= 16500) {
        this.currentTier = { rank: 'Diamond', level: 2 };
    } else if (exp >= 15000) {
        this.currentTier = { rank: 'Diamond', level: 1 };
    } else if (exp >= 14000) {
        this.currentTier = { rank: 'Platinum', level: 5 };
    } else if (exp >= 13000) {
        this.currentTier = { rank: 'Platinum', level: 4 };
    } else if (exp >= 12000) {
        this.currentTier = { rank: 'Platinum', level: 3 };
    } else if (exp >= 11000) {
        this.currentTier = { rank: 'Platinum', level: 2 };
    } else if (exp >= 10000) {
        this.currentTier = { rank: 'Platinum', level: 1 };
    } else if (exp >= 9000) {
        this.currentTier = { rank: 'Gold', level: 5 };
    } else if (exp >= 8000) {
        this.currentTier = { rank: 'Gold', level: 4 };
    } else if (exp >= 7000) {
        this.currentTier = { rank: 'Gold', level: 3 };
    } else if (exp >= 6000) {
        this.currentTier = { rank: 'Gold', level: 2 };
    } else if (exp >= 5000) {
        this.currentTier = { rank: 'Gold', level: 1 };
    } else if (exp >= 4500) {
        this.currentTier = { rank: 'Silver', level: 5 };
    } else if (exp >= 4000) {
        this.currentTier = { rank: 'Silver', level: 4 };
    } else if (exp >= 3500) {
        this.currentTier = { rank: 'Silver', level: 3 };
    } else if (exp >= 3000) {
        this.currentTier = { rank: 'Silver', level: 2 };
    } else if (exp >= 2500) {
        this.currentTier = { rank: 'Silver', level: 1 };
    } else if (exp >= 2000) {
        this.currentTier = { rank: 'Bronze', level: 5 };
    } else if (exp >= 1500) {
        this.currentTier = { rank: 'Bronze', level: 4 };
    } else if (exp >= 1000) {
        this.currentTier = { rank: 'Bronze', level: 3 };
    } else if (exp >= 500) {
        this.currentTier = { rank: 'Bronze', level: 2 };
    } else {
        this.currentTier = { rank: 'Bronze', level: 1 };
    }
};

// Exclude password and OTP fields from response
userSchema.set('toJSON', {
    transform: (doc, ret) => {
        delete ret.password;
        delete ret.otp;
        delete ret.otpExpiration;
        return ret;
    },
});

const userModel = model('User', userSchema);

module.exports = userModel;
