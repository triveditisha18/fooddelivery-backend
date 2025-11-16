const Rating = require('../models/Rating');
const Restaurant = require('../models/Restaurant');
const User = require('../models/User');
const Order = require('../models/Order');

// @desc    Create rating
// @route   POST /api/ratings
// @access  Private/Customer
const createRating = async (req, res) => {
  try {
    const { orderId, foodRating, restaurantServiceRating, deliveryRating, review } = req.body;

    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    if (order.customerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    if (order.status !== 'DELIVERED') {
      return res.status(400).json({ message: 'Order must be delivered to rate' });
    }

    // Check if already rated
    const existingRating = await Rating.findOne({ orderId });
    if (existingRating) {
      return res.status(400).json({ message: 'Order already rated' });
    }

    const rating = await Rating.create({
      orderId,
      customerId: req.user._id,
      restaurantId: order.restaurantId,
      deliveryAgentId: order.deliveryAgentId,
      foodRating,
      restaurantServiceRating,
      deliveryRating,
      review
    });

    // Update restaurant rating
    const restaurantRatings = await Rating.find({ restaurantId: order.restaurantId });
    const avgRating = restaurantRatings.reduce((sum, r) => 
      sum + (r.foodRating + r.restaurantServiceRating) / 2, 0) / restaurantRatings.length;
    
    await Restaurant.findByIdAndUpdate(order.restaurantId, {
      'rating.average': avgRating,
      'rating.count': restaurantRatings.length
    });

    // Update delivery agent rating if exists
    if (order.deliveryAgentId) {
      const agentRatings = await Rating.find({ deliveryAgentId: order.deliveryAgentId });
      const avgAgentRating = agentRatings.reduce((sum, r) => sum + r.deliveryRating, 0) / agentRatings.length;
      
      await User.findByIdAndUpdate(order.deliveryAgentId, {
        'deliveryAgentInfo.averageRating': avgAgentRating
      });
    }

    res.status(201).json({ success: true, rating });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get ratings
// @route   GET /api/ratings
// @access  Public
const getRatings = async (req, res) => {
  try {
    const { restaurantId, deliveryAgentId, orderId } = req.query;
    const filter = {};

    if (restaurantId) filter.restaurantId = restaurantId;
    if (deliveryAgentId) filter.deliveryAgentId = deliveryAgentId;
    if (orderId) filter.orderId = orderId;

    const ratings = await Rating.find(filter)
      .populate('customerId', 'username profile')
      .populate('restaurantId', 'name')
      .populate('deliveryAgentId', 'username')
      .sort({ createdAt: -1 });

    res.json({ success: true, count: ratings.length, ratings });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = { createRating, getRatings };

