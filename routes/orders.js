const express = require('express');
const router = express.Router();
const {
  getOrders,
  getOrder,
  createOrder,
  updateOrderStatus,
  assignDeliveryAgent
} = require('../controllers/orderController');
const { authenticate, authorize } = require('../middleware/auth');

// All routes require authentication
router.use(authenticate);

// @route   GET /api/orders
router.get('/', getOrders);

// @route   GET /api/orders/:id
router.get('/:id', getOrder);

// @route   POST /api/orders
router.post('/', authorize('customer'), createOrder);

// @route   PUT /api/orders/:id/status
router.put('/:id/status', updateOrderStatus);

// @route   PUT /api/orders/:id/assign-delivery
router.put('/:id/assign-delivery', authorize('admin', 'restaurant_owner'), assignDeliveryAgent);

module.exports = router;

