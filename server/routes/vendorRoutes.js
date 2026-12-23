const express = require('express');
const {
  createVendor,
  getVendors,
  getNearbyVendors,
  getVendorById,
} = require('../controllers/vendorController');
const { protect, requireRole } = require('../middleware/auth');

const router = express.Router();

// POST /api/vendors (vendor only)
router.post('/', protect, requireRole('vendor'), createVendor);

// GET /api/vendors?category=&search=
router.get('/', getVendors);

// GET /api/vendors/nearby?lat=&lng=&radius=5000
// Registered before /:id so "nearby" is not parsed as a vendor ObjectId
router.get('/nearby', getNearbyVendors);

// GET /api/vendors/:id
router.get('/:id', getVendorById);

module.exports = router;
