const Payment = require('../models/Payment');
const Order = require('../models/Order');

// @desc    Get all payments
// @route   GET /api/payments
// @access  Private
const getPayments = async (req, res) => {
  try {
    const { status, orderId } = req.query;
    const filter = {};

    if (req.user.role === 'customer') {
      filter.customerId = req.user._id;
    }

    if (status) filter.status = status;
    if (orderId) filter.orderId = orderId;

    const payments = await Payment.find(filter)
      .populate('orderId', 'orderNumber total')
      .populate('customerId', 'username email')
      .populate('restaurantId', 'name')
      .sort({ createdAt: -1 });

    res.json({ success: true, count: payments.length, payments });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Process refund
// @route   PUT /api/payments/:id/refund
// @access  Private/Admin or RestaurantOwner
const processRefund = async (req, res) => {
  try {
    const { refundAmount, refundReason } = req.body;
    const payment = await Payment.findById(req.params.id);

    if (!payment) {
      return res.status(404).json({ message: 'Payment not found' });
    }

    if (payment.status !== 'PAID') {
      return res.status(400).json({ message: 'Payment must be paid to refund' });
    }

    payment.status = 'REFUNDED';
    payment.refundAmount = refundAmount || payment.amount;
    payment.refundReason = refundReason;
    payment.refundedAt = new Date();

    await payment.save();

    // Update order payment status
    await Order.findByIdAndUpdate(payment.orderId, { paymentStatus: 'REFUNDED' });

    res.json({ success: true, payment });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = { getPayments, processRefund };

