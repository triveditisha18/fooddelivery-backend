const MenuItem = require('../models/MenuItem');
const Restaurant = require('../models/Restaurant');

// @desc    Get all menu items (with filters)
// @route   GET /api/menu-items
// @access  Public
const getMenuItems = async (req, res) => {
  try {
    const { restaurantId, category, cuisine, minPrice, maxPrice, availability } = req.query;
    const filter = {};
    
    if (restaurantId) filter.restaurantId = restaurantId;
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
    
    res.json({ success: true, count: menuItems.length, menuItems });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get single menu item
// @route   GET /api/menu-items/:id
// @access  Public
const getMenuItem = async (req, res) => {
  try {
    const menuItem = await MenuItem.findById(req.params.id)
      .populate('restaurantId', 'name address');
    
    if (!menuItem) {
      return res.status(404).json({ message: 'Menu item not found' });
    }

    res.json({ success: true, menuItem });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Create menu item
// @route   POST /api/menu-items
// @access  Private/RestaurantOwner
const createMenuItem = async (req, res) => {
  try {
    const restaurant = await Restaurant.findOne({ ownerId: req.user._id });
    
    if (!restaurant) {
      return res.status(404).json({ message: 'Restaurant not found' });
    }

    if (restaurant.status !== 'approved') {
      return res.status(403).json({ message: 'Restaurant not approved' });
    }

    const menuItem = await MenuItem.create({
      ...req.body,
      restaurantId: restaurant._id
    });

    res.status(201).json({ success: true, menuItem });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update menu item
// @route   PUT /api/menu-items/:id
// @access  Private/RestaurantOwner
const updateMenuItem = async (req, res) => {
  try {
    const menuItem = await MenuItem.findById(req.params.id)
      .populate('restaurantId');
    
    if (!menuItem) {
      return res.status(404).json({ message: 'Menu item not found' });
    }

    // Check ownership
    if (req.user.role !== 'admin' && 
        menuItem.restaurantId.ownerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    Object.assign(menuItem, req.body);
    await menuItem.save();

    res.json({ success: true, menuItem });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Delete menu item
// @route   DELETE /api/menu-items/:id
// @access  Private/RestaurantOwner
const deleteMenuItem = async (req, res) => {
  try {
    const menuItem = await MenuItem.findById(req.params.id)
      .populate('restaurantId');
    
    if (!menuItem) {
      return res.status(404).json({ message: 'Menu item not found' });
    }

    // Check ownership
    if (req.user.role !== 'admin' && 
        menuItem.restaurantId.ownerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    await menuItem.deleteOne();

    res.json({ success: true, message: 'Menu item deleted' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  getMenuItems,
  getMenuItem,
  createMenuItem,
  updateMenuItem,
  deleteMenuItem
};

