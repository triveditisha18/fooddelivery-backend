const express = require('express');
const router = express.Router();
const { createRating, getRatings } = require('../controllers/ratingController');
const { authenticate, authorize } = require('../middleware/auth');

// @route   GET /api/ratings
router.get('/', getRatings);

// Protected routes
router.use(authenticate);

// @route   POST /api/ratings
router.post('/', authorize('customer'), createRating);

module.exports = router;

