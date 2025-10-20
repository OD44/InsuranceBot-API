const mongoose = require('mongoose');
const { Schema } = mongoose;

const miniGame = new Schema({
  userId: { 
    type: Schema.Types.ObjectId, 
    ref: 'User', 
    required: true 
  },
  betAmount: { 
    type: Number, 
    min: 1,
    required: true 
  },
  currentBetAmount: {
    type: Number,
    default: 0
  },
  isActive: {
    type: Boolean,
    default: true
  },
  selections: [{
    row: Number,
    column: Number,
    multiplier: Number,
    outcome: String // 'win', 'loss'
  }],
  gameStatus: {
    type: String,
    enum: ['win', 'loss', 'cashout', 'in_progress'],
    default: 'in_progress'
  },
  finalAmount: {
    type: Number,
    default: 0
  },
  difficulty: {
    type: String,
    enum: ['EASY', 'MEDIUM', 'HARD', 'EXTREME'],
    required: true
  },
  currentRow: {
    type: Number,
    default: 0
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  completedAt: {
    type: Date,
    default: Date.now
  }
}, { 
  timestamps: true,
  toJSON: { virtuals: true } 
});

// Virtual for game duration
miniGame.virtual('duration').get(function() {
  return this.completedAt 
    ? (this.completedAt - this.createdAt) / 1000 
    : null;
});


module.exports = mongoose.model('MiniGame', miniGame);