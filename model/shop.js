const mongoose = require('mongoose');
const { Schema, model } = mongoose;

// Shop Schema
const shopSchema = new Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    cart: [
      {
        itemId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Item',
          required: true,
        },
        quantity: {
          type: Number,
          default: 1,
          min: 1,
        },
        price: {
          type: Number,
          required: true,
        },
        discount: {
          type: Number, // percentage (e.g., 13 for 13%)
          default: 0,
        },
      },
    ],
    kookiePointsAvailable: {
      type: Number,
      default: 0,
    },
    kookiePointsDeductions: {
      type: Number,
      default: 0,
    },
    fiatPaymentOption: {
      type: Boolean,
      default: false,
    },
    thirdPartyPaymentGateway: {
      type: String, // e.g., "PayPal", "Stripe", "Coinbase"
    },
    productType: {
      type: String,
      enum: ['Physical', 'Digital'],
      default: null, // Allows Shop to exist without requiring productType
    },
    categoryFilter: {
      type: String, // e.g., "T-shirts", "Game Boosts", etc.
    },
    physicalProducts: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Item',
      },
    ],
    digitalProducts: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Item',
      },
    ],
  },
  { timestamps: true }
);

// Item Schema
const itemSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      default: '',
    },
    price: {
      type: Number,
      required: true,
      min: 0, // Ensure price cannot be negative
    },
    category: {
      type: String,
      enum: ['Physical', 'Digital'],
      required: true,
    },
    stock: {
      type: Number,
      default: 0,
      min: 0, // Only relevant for physical items
    },
    isDigital: {
      type: Boolean,
      required: true, // Explicitly required to avoid confusion
    },
    deliveryDetails: {
      type: String,
      default: '',
    },
    discount: {
      type: Number, // percentage (e.g., 13 for 13%)
      default: 0,
      min: 0,
      max: 100, // Ensures discount percentage is valid
    },
    images: {
      type: [String], // Array of image URLs
      default: [],
    },
  },
  { timestamps: true }
);

const Shop = model('Shop', shopSchema);
const Item = model('Item', itemSchema);

module.exports = { Shop, Item };
