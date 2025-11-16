const express = require('express');
const router = express.Router();
const {
  getRestaurants,
  getRestaurant,
  createRestaurant,
  updateRestaurant,
  updateRestaurantStatus,
  getRestaurantMenu,
  getRestaurantAnalytics
} = require('../controllers/restaurantController');
const { authenticate, authorize } = require('../middleware/auth');

// @route   GET /api/restaurants
router.get('/', getRestaurants);

// @route   GET /api/restaurants/:id
router.get('/:id', getRestaurant);

// @route   GET /api/restaurants/:id/menu
router.get('/:id/menu', getRestaurantMenu);

// Protected routes
router.use(authenticate);

// @route   POST /api/restaurants
router.post('/', authorize('restaurant_owner'), createRestaurant);

// @route   PUT /api/restaurants/:id
router.put('/:id', authorize('restaurant_owner', 'admin'), updateRestaurant);

// @route   PUT /api/restaurants/:id/status
router.put('/:id/status', authorize('admin'), updateRestaurantStatus);

// @route   GET /api/restaurants/:id/analytics
router.get('/:id/analytics', authorize('restaurant_owner', 'admin'), getRestaurantAnalytics);

module.exports = router;

