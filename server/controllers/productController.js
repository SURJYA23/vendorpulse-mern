const Product = require('../models/Product');
const Vendor = require('../models/Vendor');
const { createHttpError } = require('../middleware/errorHandler');

/**
 * Helper to verify that a vendor exists and belongs to the authenticated user.
 */
const assertVendorOwnership = async (vendorId, userId) => {
  const vendor = await Vendor.findById(vendorId);
  if (!vendor) {
    throw createHttpError(404, 'Vendor not found', 'VENDOR_NOT_FOUND');
  }

  if (vendor.ownerId.toString() !== userId) {
    throw createHttpError(
      403,
      'You do not have permission to manage products for this vendor',
      'NOT_VENDOR_OWNER'
    );
  }

  return vendor;
};

/**
 * GET /api/products/vendor/:vendorId
 * Public: lists all products belonging to a given vendor.
 */
const getProductsByVendor = async (req, res, next) => {
  try {
    const { vendorId } = req.params;

    const vendor = await Vendor.findById(vendorId);
    if (!vendor) {
      return next(createHttpError(404, 'Vendor not found', 'VENDOR_NOT_FOUND'));
    }

    const products = await Product.find({ vendorId }).sort({ createdAt: -1 });
    return res.status(200).json(products);
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/products
 * Vendor owner only: adds a product to the vendor's catalog.
 */
const createProduct = async (req, res, next) => {
  try {
    const { vendorId, name, category, price, stock, imageUrl } = req.body;

    if (!vendorId || !name || price === undefined || stock === undefined) {
      return next(
        createHttpError(
          400,
          'vendorId, name, price, and stock are required',
          'MISSING_FIELDS'
        )
      );
    }

    await assertVendorOwnership(vendorId, req.user.id);

    const product = await Product.create({
      vendorId,
      name: name.trim(),
      category: category ? category.trim() : undefined,
      price,
      stock,
      imageUrl: typeof imageUrl === 'string' ? imageUrl.trim() : '',
    });

    return res.status(201).json(product);
  } catch (err) {
    return next(err);
  }
};

/**
 * PUT /api/products/:id
 * Vendor owner only: updates whitelisted fields on a product.
 */
const updateProduct = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return next(createHttpError(404, 'Product not found', 'PRODUCT_NOT_FOUND'));
    }

    await assertVendorOwnership(product.vendorId, req.user.id);

    const allowedFields = ['name', 'category', 'price', 'stock', 'imageUrl'];
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        product[field] =
          typeof req.body[field] === 'string' ? req.body[field].trim() : req.body[field];
      }
    }

    await product.save();
    return res.status(200).json(product);
  } catch (err) {
    return next(err);
  }
};

/**
 * DELETE /api/products/:id
 * Vendor owner only: deletes a product from the vendor's catalog.
 */
const deleteProduct = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return next(createHttpError(404, 'Product not found', 'PRODUCT_NOT_FOUND'));
    }

    await assertVendorOwnership(product.vendorId, req.user.id);

    await product.deleteOne();
    return res.status(200).json({
      message: 'Product deleted successfully',
      id: product._id,
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getProductsByVendor,
  createProduct,
  updateProduct,
  deleteProduct,
};
