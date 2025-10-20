const mongoose = require('mongoose');
const { Schema, model } = mongoose;


const swapSchema = new Schema({
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true }, // Reference to the User schema
    transactionDetails: {
      youPay: {
        amount: { type: Number, required: true }, // Example: 50
        currency: { type: String, required: true }, // Example: "ETH"
        usdEquivalent: { type: Number, required: true }, // Example: 166867.12
        maxBalance: { type: Number, required: true } // Example: 99999
      },
      youGet: {
        amount: { type: Number, required: true }, // Example: 166674
        currency: { type: String, required: true }, // Example: "USDT"
        usdEquivalent: { type: Number, required: true }, // Example: 166596.87
        maxBalance: { type: Number, required: true } // Example: 0
      }
    },
    exchangeRate: {
      rate: {
        "1 USDT": {
          equivalentETH: { type: Number, required: true }, // Example: 0.00034
          usdPrice: { type: Number, required: true } // Example: 0.999
        }
      },
      networkFees: { type: Number, required: true } // Example: 1.71
    },
    swapSettings: {
      maxSlippage: { type: String, required: true }, // Example: "5.5%"
      transactionDeadline: { type: String, required: true }, // Example: "30 minutes"
      tradeOptions: {
        default: {
          description: { type: String, required: true }, // Example: "Includes UniswapX"
          isSelected: { type: Boolean, required: true } // Example: true
        }
      }
    },
});


const swapModel = model('Swap', swapSchema);
module.exports = swapModel;