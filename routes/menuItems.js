const express = require('express');
const router = express.Router();
const {
  getMenuItems,
  getMenuItem,
  createMenuItem,
  updateMenuItem,
  deleteMenuItem
} = require('../controllers/menuItemController');
const { authenticate, authorize } = require('../middleware/auth');

// @route   GET /api/menu-items
router.get('/', getMenuItems);

// @route   GET /api/menu-items/:id
router.get('/:id', getMenuItem);

// Protected routes
router.use(authenticate);

// @route   POST /api/menu-items
router.post('/', authorize('restaurant_owner', 'restaurant_staff'), createMenuItem);

// @route   PUT /api/menu-items/:id
router.put('/:id', authorize('restaurant_owner', 'restaurant_staff', 'admin'), updateMenuItem);

// @route   DELETE /api/menu-items/:id
router.delete('/:id', authorize('restaurant_owner', 'restaurant_staff', 'admin'), deleteMenuItem);

module.exports = router;

