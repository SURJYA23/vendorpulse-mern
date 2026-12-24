const express = require('express');
const {
  searchProducts,
  getProductsByVendor,
  createProduct,
  updateProduct,
  deleteProduct,
} = require('../controllers/productController');
const { protect, requireRole } = require('../middleware/auth');

const router = express.Router();

// GET /api/products/search?q=&category= (registered before parameterized routes)
router.get('/search', searchProducts);

// GET /api/products/vendor/:vendorId
router.get('/vendor/:vendorId', getProductsByVendor);

// Vendor owner only routes
router.post('/', protect, requireRole('vendor'), createProduct);
router.put('/:id', protect, requireRole('vendor'), updateProduct);
router.delete('/:id', protect, requireRole('vendor'), deleteProduct);

module.exports = router;
