const express = require('express');
const {
  createOrder,
  getMyOrders,
  updateOrderStatus,
} = require('../controllers/orderController');
const { protect, requireRole } = require('../middleware/auth');

const router = express.Router();

// POST /api/orders (customer places an order)
router.post('/', protect, requireRole('customer'), createOrder);

// GET /api/orders/my (customer's own orders or vendor's shop orders)
router.get('/my', protect, getMyOrders);

// PATCH /api/orders/:id/status (vendor updates order status)
router.patch('/:id/status', protect, requireRole('vendor'), updateOrderStatus);

module.exports = router;
