const Complaint = require('../models/Complaint');

// @desc    Get all complaints
// @route   GET /api/complaints
// @access  Private
const getComplaints = async (req, res) => {
  try {
    const { status, type } = req.query;
    const filter = {};

    if (req.user.role === 'customer') {
      filter.customerId = req.user._id;
    }

    if (status) filter.status = status;
    if (type) filter.type = type;

    const complaints = await Complaint.find(filter)
      .populate('customerId', 'username email')
      .populate('restaurantId', 'name')
      .populate('deliveryAgentId', 'username')
      .populate('orderId', 'orderNumber')
      .sort({ createdAt: -1 });

    res.json({ success: true, count: complaints.length, complaints });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Create complaint
// @route   POST /api/complaints
// @access  Private/Customer
const createComplaint = async (req, res) => {
  try {
    const complaint = await Complaint.create({
      ...req.body,
      customerId: req.user._id
    });

    const populatedComplaint = await Complaint.findById(complaint._id)
      .populate('restaurantId', 'name')
      .populate('deliveryAgentId', 'username');

    res.status(201).json({ success: true, complaint: populatedComplaint });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update complaint status
// @route   PUT /api/complaints/:id/status
// @access  Private/Admin
const updateComplaintStatus = async (req, res) => {
  try {
    const { status, resolutionNotes } = req.body;
    const complaint = await Complaint.findById(req.params.id);

    if (!complaint) {
      return res.status(404).json({ message: 'Complaint not found' });
    }

    complaint.status = status;
    if (resolutionNotes) complaint.resolutionNotes = resolutionNotes;
    if (status === 'resolved' || status === 'closed') {
      complaint.resolvedBy = req.user._id;
      complaint.resolvedAt = new Date();
    }

    await complaint.save();

    res.json({ success: true, complaint });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = { getComplaints, createComplaint, updateComplaintStatus };

