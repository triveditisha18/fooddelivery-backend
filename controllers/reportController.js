const MenuItem = require('../models/MenuItem');
const User = require('../models/User');
const Order = require('../models/Order');
const Payment = require('../models/Payment');
const Rating = require('../models/Rating');

// @desc    Food items report
// @route   GET /api/reports/food-items
// @access  Private/Admin
const getFoodItemsReport = async (req, res) => {
  try {
    const { category, cuisine, minPrice, maxPrice, availability } = req.query;
    const filter = {};

    if (category) filter.category = category;
    if (cuisine) filter.cuisine = cuisine;
    if (availability !== undefined) filter.availability = availability === 'true';
    
    if (minPrice || maxPrice) {
      filter.price = {};
      if (minPrice) filter.price.$gte = Number(minPrice);
      if (maxPrice) filter.price.$lte = Number(maxPrice);
    }

    const menuItems = await MenuItem.find(filter)
      .populate('restaurantId', 'name')
      .sort({ category: 1, name: 1 });

    res.json({
      success: true,
      count: menuItems.length,
      filters: { category, cuisine, minPrice, maxPrice, availability },
      menuItems
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Users report
// @route   GET /api/reports/users
// @access  Private/Admin
const getUsersReport = async (req, res) => {
  try {
    const { role, status } = req.query;
    const filter = {};
    if (role) filter.role = role;
    if (status) filter.status = status;

    const users = await User.find(filter)
      .select('-password')
      .sort({ createdAt: -1 });

    // Group by role
    const grouped = {
      customers: users.filter(u => u.role === 'customer'),
      restaurant_owners: users.filter(u => u.role === 'restaurant_owner'),
      delivery_agents: users.filter(u => u.role === 'delivery_agent'),
      admins: users.filter(u => u.role === 'admin')
    };

    res.json({
      success: true,
      total: users.length,
      filters: { role, status },
      grouped,
      users
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Orders report
// @route   GET /api/reports/orders
// @access  Private/Admin
const getOrdersReport = async (req, res) => {
  try {
    const { status, startDate, endDate } = req.query;
    const filter = {};

    if (status) filter.status = status;
    if (startDate || endDate) {
      filter.placedAt = {};
      if (startDate) filter.placedAt.$gte = new Date(startDate);
      if (endDate) filter.placedAt.$lte = new Date(endDate);
    }

    const orders = await Order.find(filter)
      .populate('customerId', 'username email')
      .populate('restaurantId', 'name')
      .populate('deliveryAgentId', 'username')
      .populate('items.menuItemId', 'name')
      .sort({ placedAt: -1 });

    const totalRevenue = orders
      .filter(o => o.status === 'DELIVERED')
      .reduce((sum, o) => sum + o.total, 0);

    res.json({
      success: true,
      count: orders.length,
      totalRevenue,
      filters: { status, startDate, endDate },
      orders
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Payments & delivery performance report
// @route   GET /api/reports/payments-delivery
// @access  Private/Admin
const getPaymentsDeliveryReport = async (req, res) => {
  try {
    const payments = await Payment.find()
      .populate('orderId', 'status deliveryAgentId')
      .populate('customerId', 'username')
      .populate('restaurantId', 'name')
      .sort({ createdAt: -1 });

    const paymentStats = {
      total: payments.length,
      paid: payments.filter(p => p.status === 'PAID').length,
      pending: payments.filter(p => p.status === 'PENDING').length,
      refunded: payments.filter(p => p.status === 'REFUNDED').length,
      failed: payments.filter(p => p.status === 'FAILED').length
    };

    // Delivery agent performance
    const deliveryAgents = await User.find({ role: 'delivery_agent' });
    const agentPerformance = await Promise.all(
      deliveryAgents.map(async (agent) => {
        const orders = await Order.find({ 
          deliveryAgentId: agent._id,
          status: 'DELIVERED'
        });

        const ratings = await Rating.find({ deliveryAgentId: agent._id });
        const avgRating = ratings.length > 0
          ? ratings.reduce((sum, r) => sum + r.deliveryRating, 0) / ratings.length
          : 0;

        // Calculate on-time vs delayed (simplified: delivered within 1 hour of ready)
        const onTime = orders.filter(o => {
          if (!o.readyAt || !o.deliveredAt) return false;
          const diff = (o.deliveredAt - o.readyAt) / (1000 * 60 * 60); // hours
          return diff <= 1;
        }).length;

        return {
          agentId: agent._id,
          username: agent.username,
          totalDeliveries: orders.length,
          onTimeDeliveries: onTime,
          delayedDeliveries: orders.length - onTime,
          averageRating: avgRating,
          totalEarnings: agent.deliveryAgentInfo.totalEarnings
        };
      })
    );

    res.json({
      success: true,
      paymentStats,
      refundHistory: payments.filter(p => p.status === 'REFUNDED'),
      agentPerformance
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  getFoodItemsReport,
  getUsersReport,
  getOrdersReport,
  getPaymentsDeliveryReport
};

