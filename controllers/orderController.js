const Order = require('../models/Order');
const MenuItem = require('../models/MenuItem');
const Payment = require('../models/Payment');
const Restaurant = require('../models/Restaurant');

// @desc    Get all orders (with filters)
// @route   GET /api/orders
// @access  Private
const getOrders = async (req, res) => {
  try {
    const { status, restaurantId, customerId } = req.query;
    const filter = {};

    // Role-based filtering
    if (req.user.role === 'customer') {
      filter.customerId = req.user._id;
    } else if (req.user.role === 'restaurant_owner' || req.user.role === 'restaurant_staff') {
      const restaurant = await Restaurant.findOne({ ownerId: req.user._id });
      if (restaurant) {
        filter.restaurantId = restaurant._id;
      } else {
        return res.json({ success: true, count: 0, orders: [] });
      }
    } else if (req.user.role === 'delivery_agent') {
      filter.deliveryAgentId = req.user._id;
    }

    if (status) filter.status = status;
    if (restaurantId && req.user.role === 'admin') filter.restaurantId = restaurantId;
    if (customerId && req.user.role === 'admin') filter.customerId = customerId;

    const orders = await Order.find(filter)
      .populate('customerId', 'username email profile')
      .populate('restaurantId', 'name address')
      .populate('deliveryAgentId', 'username profile')
      .populate('items.menuItemId', 'name image')
      .sort({ placedAt: -1 });

    res.json({ success: true, count: orders.length, orders });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get single order
// @route   GET /api/orders/:id
// @access  Private
const getOrder = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id)
      .populate('customerId', 'username email profile')
      .populate('restaurantId', 'name address contact')
      .populate('deliveryAgentId', 'username profile deliveryAgentInfo')
      .populate('items.menuItemId', 'name image description');

    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    // Check authorization
    const isAuthorized = 
      req.user.role === 'admin' ||
      order.customerId._id.toString() === req.user._id.toString() ||
      order.restaurantId.ownerId.toString() === req.user._id.toString() ||
      (order.deliveryAgentId && order.deliveryAgentId._id.toString() === req.user._id.toString());

    if (!isAuthorized) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    res.json({ success: true, order });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Create order
// @route   POST /api/orders
// @access  Private/Customer
const createOrder = async (req, res) => {
  try {
    const { items, restaurantId, deliveryAddress, paymentMethod } = req.body;

    if (!items || items.length === 0) {
      return res.status(400).json({ message: 'Order items required' });
    }

    // Validate menu items and calculate totals
    let subtotal = 0;
    const orderItems = [];

    for (const item of items) {
      const menuItem = await MenuItem.findById(item.menuItemId);
      
      if (!menuItem) {
        return res.status(404).json({ message: `Menu item ${item.menuItemId} not found` });
      }

      if (!menuItem.availability || menuItem.quantity < item.quantity) {
        return res.status(400).json({ 
          message: `${menuItem.name} is not available or out of stock` 
        });
      }

      if (menuItem.restaurantId.toString() !== restaurantId) {
        return res.status(400).json({ message: 'All items must be from the same restaurant' });
      }

      const itemSubtotal = menuItem.price * item.quantity;
      subtotal += itemSubtotal;

      orderItems.push({
        menuItemId: menuItem._id,
        name: menuItem.name,
        price: menuItem.price,
        quantity: item.quantity,
        customization: item.customization || '',
        subtotal: itemSubtotal
      });

      // Update quantity
      menuItem.quantity -= item.quantity;
      if (menuItem.quantity === 0) {
        menuItem.availability = false;
      }
      await menuItem.save();
    }

    const deliveryFee = 50; // Fixed delivery fee
    const tax = subtotal * 0.18; // 18% tax
    const total = subtotal + deliveryFee + tax;

    const order = await Order.create({
      customerId: req.user._id,
      restaurantId,
      items: orderItems,
      subtotal,
      deliveryFee,
      tax,
      total,
      deliveryAddress,
      paymentMethod,
      status: 'PLACED'
    });

    // Create payment record
    await Payment.create({
      orderId: order._id,
      customerId: req.user._id,
      restaurantId,
      amount: total,
      paymentMethod,
      status: paymentMethod === 'COD' ? 'PENDING' : 'PAID'
    });

    const populatedOrder = await Order.findById(order._id)
      .populate('restaurantId', 'name')
      .populate('items.menuItemId', 'name image');

    res.status(201).json({ success: true, order: populatedOrder });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update order status
// @route   PUT /api/orders/:id/status
// @access  Private
const updateOrderStatus = async (req, res) => {
  try {
    const { status, cancellationReason } = req.body;
    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    // Validate status transition based on role
    const validTransitions = {
      restaurant_owner: ['ACCEPTED', 'PREPARING', 'READY_FOR_PICKUP', 'CANCELLED'],
      delivery_agent: ['PICKED_UP', 'ON_THE_WAY', 'DELIVERED', 'FAILED'],
      customer: ['CANCELLED'],
      admin: ['PLACED', 'ACCEPTED', 'PREPARING', 'READY_FOR_PICKUP', 'ASSIGNED', 
              'PICKED_UP', 'ON_THE_WAY', 'DELIVERED', 'CANCELLED', 'FAILED']
    };

    const allowedStatuses = validTransitions[req.user.role] || [];
    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({ message: 'Invalid status transition for your role' });
    }

    // Check authorization
    if (req.user.role === 'restaurant_owner' || req.user.role === 'restaurant_staff') {
      const restaurant = await Restaurant.findOne({ ownerId: req.user._id });
      if (!restaurant || order.restaurantId.toString() !== restaurant._id.toString()) {
        return res.status(403).json({ message: 'Not authorized' });
      }
    } else if (req.user.role === 'delivery_agent') {
      if (!order.deliveryAgentId || 
          order.deliveryAgentId.toString() !== req.user._id.toString()) {
        return res.status(403).json({ message: 'Not authorized' });
      }
    } else if (req.user.role === 'customer') {
      if (order.customerId.toString() !== req.user._id.toString()) {
        return res.status(403).json({ message: 'Not authorized' });
      }
      if (order.status !== 'PLACED' && order.status !== 'ACCEPTED') {
        return res.status(400).json({ message: 'Cannot cancel order at this stage' });
      }
    }

    const oldStatus = order.status;
    order.status = status;

    // Update timestamps
    const now = new Date();
    if (status === 'ACCEPTED') order.acceptedAt = now;
    if (status === 'PREPARING') order.preparingAt = now;
    if (status === 'READY_FOR_PICKUP') order.readyAt = now;
    if (status === 'PICKED_UP') order.pickedUpAt = now;
    if (status === 'DELIVERED') order.deliveredAt = now;
    if (status === 'CANCELLED') {
      order.cancelledAt = now;
      order.cancellationReason = cancellationReason || 'Cancelled by user';
      
      // Refund if paid
      if (order.paymentStatus === 'PAID') {
        order.paymentStatus = 'REFUNDED';
        await Payment.findOneAndUpdate(
          { orderId: order._id },
          { status: 'REFUNDED', refundAmount: order.total, refundedAt: now }
        );
      }
    }

    await order.save();

    res.json({ success: true, order });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Assign delivery agent
// @route   PUT /api/orders/:id/assign-delivery
// @access  Private/Admin or RestaurantOwner
const assignDeliveryAgent = async (req, res) => {
  try {
    const { deliveryAgentId } = req.body;
    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    if (order.status !== 'READY_FOR_PICKUP') {
      return res.status(400).json({ message: 'Order must be ready for pickup' });
    }

    order.deliveryAgentId = deliveryAgentId;
    order.status = 'ASSIGNED';
    await order.save();

    res.json({ success: true, order });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  getOrders,
  getOrder,
  createOrder,
  updateOrderStatus,
  assignDeliveryAgent
};

