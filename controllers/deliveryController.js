const Order = require('../models/Order');
const User = require('../models/User');
const DeliveryWallet = require('../models/DeliveryWallet');

// @desc    Get available deliveries
// @route   GET /api/delivery/available
// @access  Private/DeliveryAgent
const getAvailableDeliveries = async (req, res) => {
  try {
    const orders = await Order.find({
      status: 'READY_FOR_PICKUP',
      deliveryAgentId: null
    })
      .populate('restaurantId', 'name address coordinates')
      .populate('customerId', 'profile')
      .sort({ readyAt: 1 });

    res.json({ success: true, count: orders.length, orders });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Accept delivery
// @route   PUT /api/delivery/:orderId/accept
// @access  Private/DeliveryAgent
const acceptDelivery = async (req, res) => {
  try {
    const order = await Order.findById(req.params.orderId);

    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    if (order.status !== 'READY_FOR_PICKUP' && order.status !== 'ASSIGNED') {
      return res.status(400).json({ message: 'Order not available for delivery' });
    }

    // Check agent availability
    const agent = await User.findById(req.user._id);
    if (agent.deliveryAgentInfo.availabilityStatus !== 'online') {
      return res.status(400).json({ message: 'Please set your status to online' });
    }

    order.deliveryAgentId = req.user._id;
    order.status = 'ASSIGNED';
    await order.save();

    res.json({ success: true, order });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update delivery agent availability
// @route   PUT /api/delivery/availability
// @access  Private/DeliveryAgent
const updateAvailability = async (req, res) => {
  try {
    const { availabilityStatus } = req.body;
    const user = await User.findById(req.user._id);

    user.deliveryAgentInfo.availabilityStatus = availabilityStatus;
    await user.save();

    res.json({ success: true, user });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get delivery wallet
// @route   GET /api/delivery/wallet
// @access  Private/DeliveryAgent
const getWallet = async (req, res) => {
  try {
    let wallet = await DeliveryWallet.findOne({ deliveryAgentId: req.user._id });

    if (!wallet) {
      wallet = await DeliveryWallet.create({ deliveryAgentId: req.user._id });
    }

    res.json({ success: true, wallet });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update delivery agent performance (called when order is delivered)
// @route   PUT /api/delivery/performance
// @access  Private/System
const updatePerformance = async (req, res) => {
  try {
    const { deliveryAgentId, orderId, payoutAmount } = req.body;

    const user = await User.findById(deliveryAgentId);
    if (!user) {
      return res.status(404).json({ message: 'Delivery agent not found' });
    }

    // Update user stats
    user.deliveryAgentInfo.totalDeliveries += 1;
    user.deliveryAgentInfo.totalEarnings += payoutAmount || 50; // Default payout
    await user.save();

    // Update wallet
    let wallet = await DeliveryWallet.findOne({ deliveryAgentId });
    if (!wallet) {
      wallet = await DeliveryWallet.create({ deliveryAgentId });
    }

    wallet.totalEarnings += payoutAmount || 50;
    wallet.pendingPayout += payoutAmount || 50;
    wallet.transactions.push({
      type: 'earning',
      amount: payoutAmount || 50,
      orderId,
      description: 'Delivery completed'
    });
    await wallet.save();

    res.json({ success: true, wallet });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  getAvailableDeliveries,
  acceptDelivery,
  updateAvailability,
  getWallet,
  updatePerformance
};

