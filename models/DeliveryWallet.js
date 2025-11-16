const mongoose = require('mongoose');

const deliveryWalletSchema = new mongoose.Schema({
  deliveryAgentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true
  },
  totalEarnings: {
    type: Number,
    default: 0
  },
  pendingPayout: {
    type: Number,
    default: 0
  },
  paidOut: {
    type: Number,
    default: 0
  },
  incentives: [{
    amount: Number,
    reason: String,
    date: {
      type: Date,
      default: Date.now
    }
  }],
  penalties: [{
    amount: Number,
    reason: String,
    date: {
      type: Date,
      default: Date.now
    }
  }],
  transactions: [{
    type: {
      type: String,
      enum: ['earning', 'payout', 'incentive', 'penalty']
    },
    amount: Number,
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order'
    },
    description: String,
    date: {
      type: Date,
      default: Date.now
    }
  }],
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('DeliveryWallet', deliveryWalletSchema);

