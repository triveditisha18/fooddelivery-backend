const express = require('express');
const router = express.Router();
const { getUsers, getUser, updateUserStatus, updateUser } = require('../controllers/userController');
const { authenticate, authorize } = require('../middleware/auth');

// All routes require authentication
router.use(authenticate);

// @route   GET /api/users
router.get('/', authorize('admin'), getUsers);

// @route   GET /api/users/:id
router.get('/:id', getUser);

// @route   PUT /api/users/:id/status
router.put('/:id/status', authorize('admin'), updateUserStatus);

// @route   PUT /api/users/:id
router.put('/:id', updateUser);

module.exports = router;

