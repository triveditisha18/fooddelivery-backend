const express = require('express');
const router = express.Router();
const { getPayments, processRefund } = require('../controllers/paymentController');
const { authenticate, authorize } = require('../middleware/auth');

// All routes require authentication
router.use(authenticate);

// @route   GET /api/payments
router.get('/', getPayments);

// @route   PUT /api/payments/:id/refund
router.put('/:id/refund', authorize('admin', 'restaurant_owner'), processRefund);

module.exports = router;

