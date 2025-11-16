const express = require('express');
const router = express.Router();
const {
  getFoodItemsReport,
  getUsersReport,
  getOrdersReport,
  getPaymentsDeliveryReport
} = require('../controllers/reportController');
const { authenticate, authorize } = require('../middleware/auth');

// All routes require admin authentication
router.use(authenticate);
router.use(authorize('admin'));

// @route   GET /api/reports/food-items
router.get('/food-items', getFoodItemsReport);

// @route   GET /api/reports/users
router.get('/users', getUsersReport);

// @route   GET /api/reports/orders
router.get('/orders', getOrdersReport);

// @route   GET /api/reports/payments-delivery
router.get('/payments-delivery', getPaymentsDeliveryReport);

module.exports = router;

