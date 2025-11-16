const Restaurant = require('../models/Restaurant');
const MenuItem = require('../models/MenuItem');
const Order = require('../models/Order');
const User = require('../models/User');

// @desc    Get all restaurants
// @route   GET /api/restaurants
// @access  Public
const getRestaurants = async (req, res) => {
  try {
    const { cuisine, status, city } = req.query;
    const filter = {};
    
    if (cuisine) filter.cuisine = { $in: [cuisine] };
    if (status) filter.status = status;
    if (city) filter['address.city'] = city;

    const restaurants = await Restaurant.find(filter).populate('ownerId', 'username email');
    res.json({ success: true, count: restaurants.length, restaurants });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get single restaurant
// @route   GET /api/restaurants/:id
// @access  Public
const getRestaurant = async (req, res) => {
  try {
    const restaurant = await Restaurant.findById(req.params.id)
      .populate('ownerId', 'username email profile');
    
    if (!restaurant) {
      return res.status(404).json({ message: 'Restaurant not found' });
    }

    res.json({ success: true, restaurant });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Create restaurant
// @route   POST /api/restaurants
// @access  Private/RestaurantOwner
const createRestaurant = async (req, res) => {
  try {
    const restaurant = await Restaurant.create({
      ...req.body,
      ownerId: req.user._id
    });

    // Link restaurant to user
    await User.findByIdAndUpdate(req.user._id, { restaurantId: restaurant._id });

    res.status(201).json({ success: true, restaurant });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update restaurant
// @route   PUT /api/restaurants/:id
// @access  Private/RestaurantOwner
const updateRestaurant = async (req, res) => {
  try {
    const restaurant = await Restaurant.findById(req.params.id);
    
    if (!restaurant) {
      return res.status(404).json({ message: 'Restaurant not found' });
    }

    // Check ownership or admin
    if (req.user.role !== 'admin' && restaurant.ownerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    Object.assign(restaurant, req.body);
    await restaurant.save();

    res.json({ success: true, restaurant });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update restaurant status (approve/reject)
// @route   PUT /api/restaurants/:id/status
// @access  Private/Admin
const updateRestaurantStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const restaurant = await Restaurant.findById(req.params.id);
    
    if (!restaurant) {
      return res.status(404).json({ message: 'Restaurant not found' });
    }

    restaurant.status = status;
    if (status === 'approved') {
      restaurant.approvedAt = new Date();
      // Activate owner account
      await User.findByIdAndUpdate(restaurant.ownerId, { status: 'active' });
    }
    await restaurant.save();

    res.json({ success: true, restaurant });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get restaurant menu
// @route   GET /api/restaurants/:id/menu
// @access  Public
const getRestaurantMenu = async (req, res) => {
  try {
    const { category, cuisine, availability } = req.query;
    const filter = { restaurantId: req.params.id };
    
    if (category) filter.category = category;
    if (cuisine) filter.cuisine = cuisine;
    if (availability !== undefined) filter.availability = availability === 'true';

    const menuItems = await MenuItem.find(filter).sort({ category: 1, name: 1 });
    res.json({ success: true, count: menuItems.length, menuItems });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get restaurant analytics
// @route   GET /api/restaurants/:id/analytics
// @access  Private/RestaurantOwner
const getRestaurantAnalytics = async (req, res) => {
  try {
    const restaurant = await Restaurant.findById(req.params.id);
    
    if (!restaurant) {
      return res.status(404).json({ message: 'Restaurant not found' });
    }

    // Check ownership
    if (req.user.role !== 'admin' && restaurant.ownerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const orders = await Order.find({ restaurantId: req.params.id });
    const totalOrders = orders.length;
    const totalRevenue = orders
      .filter(o => o.status === 'DELIVERED')
      .reduce((sum, o) => sum + o.total, 0);
    const averageOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;

    // Daily/weekly stats
    const now = new Date();
    const lastWeek = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const weeklyOrders = orders.filter(o => o.placedAt >= lastWeek);
    const weeklyRevenue = weeklyOrders
      .filter(o => o.status === 'DELIVERED')
      .reduce((sum, o) => sum + o.total, 0);

    res.json({
      success: true,
      analytics: {
        totalOrders,
        totalRevenue,
        averageOrderValue,
        weeklyOrders: weeklyOrders.length,
        weeklyRevenue,
        statusBreakdown: {
          PLACED: orders.filter(o => o.status === 'PLACED').length,
          ACCEPTED: orders.filter(o => o.status === 'ACCEPTED').length,
          PREPARING: orders.filter(o => o.status === 'PREPARING').length,
          DELIVERED: orders.filter(o => o.status === 'DELIVERED').length,
          CANCELLED: orders.filter(o => o.status === 'CANCELLED').length
        }
      }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  getRestaurants,
  getRestaurant,
  createRestaurant,
  updateRestaurant,
  updateRestaurantStatus,
  getRestaurantMenu,
  getRestaurantAnalytics
};

