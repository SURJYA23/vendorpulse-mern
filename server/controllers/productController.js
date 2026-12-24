const Product = require('../models/Product');
const Vendor = require('../models/Vendor');
const { createHttpError } = require('../middleware/errorHandler');
const {
  matchesCategory,
  normalizeText,
  scoreProduct,
} = require('../utils/searchMatcher');

/**
 * Validates and normalizes numeric price (>= 0, finite).
 */
const parseValidPrice = (value) => {
  const num = Number(value);
  if (value === '' || value === null || value === undefined || !Number.isFinite(num) || num < 0) {
    throw createHttpError(400, 'price must be a finite number >= 0', 'INVALID_PRICE');
  }
  return Math.round(num * 100) / 100;
};

/**
 * Validates and normalizes integer stock (>= 0).
 */
const parseValidStock = (value) => {
  const num = Number(value);
  if (value === '' || value === null || value === undefined || !Number.isInteger(num) || num < 0) {
    throw createHttpError(400, 'stock must be a non-negative integer', 'INVALID_STOCK');
  }
  return num;
};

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
 * GET /api/products/search?q=&category=
 * Public: relevance-ranked fuzzy search across all products and their shop names.
 * Never exposes vendor owner PII.
 */
const searchProducts = async (req, res, next) => {
  try {
    const query = typeof req.query.q === 'string' ? req.query.q : '';
    const categoryFilter = typeof req.query.category === 'string' ? req.query.category : '';
    const hasQuery = Boolean(normalizeText(query));
    const hasCategory = Boolean(
      normalizeText(categoryFilter) && normalizeText(categoryFilter) !== 'all'
    );

    const [products, vendors] = await Promise.all([
      Product.find({})
        .select('_id vendorId name category description price stock imageUrl createdAt')
        .lean(),
      Vendor.find({}).select('_id shopName category address').lean(),
    ]);

    const vendorMap = new Map(vendors.map((v) => [String(v._id), v]));

    const ranked = [];
    for (const product of products) {
      const vendor = vendorMap.get(String(product.vendorId));
      if (!vendor) continue;

      if (
        hasCategory &&
        !matchesCategory(product.category, categoryFilter) &&
        !matchesCategory(vendor.category, categoryFilter)
      ) {
        continue;
      }

      if (!hasQuery) {
        ranked.push({
          ...product,
          vendor: {
            _id: vendor._id,
            shopName: vendor.shopName,
            category: vendor.category,
            address: vendor.address,
          },
          _score: 0,
        });
        continue;
      }

      const pScore = scoreProduct(product, query);
      // Light boost if the query also matches the shop name/category
      const shopBoost = scoreProduct(
        { name: vendor.shopName, category: vendor.category },
        query
      ) * 0.35;

      const total = pScore + shopBoost;
      if (pScore <= 0 && shopBoost <= 0) continue;

      ranked.push({
        ...product,
        vendor: {
          _id: vendor._id,
          shopName: vendor.shopName,
          category: vendor.category,
          address: vendor.address,
        },
        _score: total,
      });
    }

    if (hasQuery) {
      ranked.sort((a, b) => b._score - a._score);
    }

    const results = ranked.slice(0, 24).map(({ _score, ...rest }) => rest);
    return res.status(200).json(results);
  } catch (err) {
    return next(err);
  }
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

    if (!vendorId || typeof name !== 'string' || !name.trim() || price === undefined || stock === undefined) {
      return next(
        createHttpError(
          400,
          'vendorId, name, price, and stock are required',
          'MISSING_FIELDS'
        )
      );
    }

    const validatedPrice = parseValidPrice(price);
    const validatedStock = parseValidStock(stock);

    await assertVendorOwnership(vendorId, req.user.id);

    const product = await Product.create({
      vendorId,
      name: name.trim(),
      category: typeof category === 'string' && category.trim() ? category.trim() : undefined,
      price: validatedPrice,
      stock: validatedStock,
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

    if (req.body.name !== undefined) {
      if (typeof req.body.name !== 'string' || !req.body.name.trim()) {
        return next(createHttpError(400, 'name must be a non-empty string', 'INVALID_NAME'));
      }
      product.name = req.body.name.trim();
    }

    if (req.body.category !== undefined) {
      product.category = typeof req.body.category === 'string' ? req.body.category.trim() : '';
    }

    if (req.body.imageUrl !== undefined) {
      product.imageUrl = typeof req.body.imageUrl === 'string' ? req.body.imageUrl.trim() : '';
    }

    if (req.body.price !== undefined) {
      product.price = parseValidPrice(req.body.price);
    }

    if (req.body.stock !== undefined) {
      product.stock = parseValidStock(req.body.stock);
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
  searchProducts,
  getProductsByVendor,
  createProduct,
  updateProduct,
  deleteProduct,
};
