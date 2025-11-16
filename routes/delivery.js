const express = require('express');
const router = express.Router();
const {
  getAvailableDeliveries,
  acceptDelivery,
  updateAvailability,
  getWallet,
  updatePerformance
} = require('../controllers/deliveryController');
const { authenticate, authorize } = require('../middleware/auth');

// All routes require authentication
router.use(authenticate);

// @route   GET /api/delivery/available
router.get('/available', authorize('delivery_agent'), getAvailableDeliveries);

// @route   PUT /api/delivery/:orderId/accept
router.put('/:orderId/accept', authorize('delivery_agent'), acceptDelivery);

// @route   PUT /api/delivery/availability
router.put('/availability', authorize('delivery_agent'), updateAvailability);

// @route   GET /api/delivery/wallet
router.get('/wallet', authorize('delivery_agent'), getWallet);

// @route   PUT /api/delivery/performance
router.put('/performance', authorize('admin'), updatePerformance);

module.exports = router;

