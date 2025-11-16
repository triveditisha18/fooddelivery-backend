const express = require('express');
const router = express.Router();
const { getComplaints, createComplaint, updateComplaintStatus } = require('../controllers/complaintController');
const { authenticate, authorize } = require('../middleware/auth');

// All routes require authentication
router.use(authenticate);

// @route   GET /api/complaints
router.get('/', getComplaints);

// @route   POST /api/complaints
router.post('/', authorize('customer'), createComplaint);

// @route   PUT /api/complaints/:id/status
router.put('/:id/status', authorize('admin'), updateComplaintStatus);

module.exports = router;

