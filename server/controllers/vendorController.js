const Vendor = require('../models/Vendor');
const Product = require('../models/Product');
const { createHttpError } = require('../middleware/errorHandler');
const {
  matchesCategory,
  normalizeText,
  scoreVendor,
  scoreProduct,
} = require('../utils/searchMatcher');

/**
 * Validates that coordinates are a finite [lng, lat] pair within valid bounds.
 */
const isValidLngLat = (coords) => {
  if (!Array.isArray(coords) || coords.length !== 2) return false;
  const [lng, lat] = coords.map(Number);
  return (
    Number.isFinite(lng) &&
    Number.isFinite(lat) &&
    lng >= -180 &&
    lng <= 180 &&
    lat >= -90 &&
    lat <= 90
  );
};

/**
 * POST /api/vendors
 * Vendor-only: creates a new shop linked to the authenticated vendor user.
 */
const createVendor = async (req, res, next) => {
  try {
    const { shopName, category, address, location, lat, lng } = req.body;

    if (
      typeof shopName !== 'string' ||
      typeof category !== 'string' ||
      typeof address !== 'string' ||
      !shopName.trim() ||
      !category.trim() ||
      !address.trim()
    ) {
      return next(
        createHttpError(
          400,
          'shopName, category, and address are required',
          'MISSING_FIELDS'
        )
      );
    }

    let rawCoords = location?.coordinates;
    if (!rawCoords && lat !== undefined && lng !== undefined) {
      rawCoords = [lng, lat];
    }

    if (!isValidLngLat(rawCoords)) {
      return next(
        createHttpError(
          400,
          'Valid coordinates [lng (-180..180), lat (-90..90)] are required',
          'INVALID_LOCATION'
        )
      );
    }

    const vendor = await Vendor.create({
      ownerId: req.user.id,
      shopName: shopName.trim(),
      category: category.trim(),
      address: address.trim(),
      location: {
        type: 'Point',
        coordinates: [Number(rawCoords[0]), Number(rawCoords[1])],
      },
    });

    return res.status(201).json(vendor);
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/vendors?category=&search=
 * Public: relevance-ranked search across vendor fields AND their products' fields
 * (exact, prefix, substring, multi-token, and Levenshtein fuzzy matching).
 * Never exposes owner email/personal data.
 */
const getVendors = async (req, res, next) => {
  try {
    const categoryFilter = typeof req.query.category === 'string' ? req.query.category : '';
    const searchQuery = typeof req.query.search === 'string' ? req.query.search : '';
    const hasSearch = Boolean(normalizeText(searchQuery));
    const hasCategory = Boolean(
      normalizeText(categoryFilter) && normalizeText(categoryFilter) !== 'all'
    );

    const allVendors = await Vendor.find({}).sort({ createdAt: -1 }).lean();

    // Fast path: no filters applied
    if (!hasSearch && !hasCategory) {
      return res.status(200).json(allVendors);
    }

    const allProducts = await Product.find({})
      .select('_id vendorId name category description price stock imageUrl')
      .lean();

    const productsByVendor = new Map();
    for (const prod of allProducts) {
      const key = String(prod.vendorId);
      if (!productsByVendor.has(key)) productsByVendor.set(key, []);
      productsByVendor.get(key).push(prod);
    }

    const ranked = [];

    for (const vendor of allVendors) {
      const vendorProducts = productsByVendor.get(String(vendor._id)) || [];

      const vendorMatchesCategory = !hasCategory || matchesCategory(vendor.category, categoryFilter);
      const matchingCatProducts = hasCategory
        ? vendorProducts.filter((p) => matchesCategory(p.category, categoryFilter))
        : vendorProducts;

      // Skip vendor entirely if neither the shop nor any of its products match the category filter
      if (hasCategory && !vendorMatchesCategory && matchingCatProducts.length === 0) {
        continue;
      }

      if (!hasSearch) {
        ranked.push({
          ...vendor,
          matchedProducts: (vendorMatchesCategory ? vendorProducts : matchingCatProducts)
            .slice(0, 4)
            .map(({ _id, name, price, stock, imageUrl, category }) => ({
              _id,
              name,
              price,
              stock,
              imageUrl: imageUrl || '',
              category: category || '',
            })),
          _score: vendorMatchesCategory ? 10 : 5,
        });
        continue;
      }

      const vScore = scoreVendor(vendor, searchQuery);
      const scoredProducts = (hasCategory && !vendorMatchesCategory
        ? matchingCatProducts
        : vendorProducts
      )
        .map((p) => ({
          product: p,
          score: scoreProduct(p, searchQuery),
        }))
        .filter((entry) => entry.score > 0)
        .sort((a, b) => b.score - a.score);

      const bestProductScore = scoredProducts.length > 0 ? scoredProducts[0].score : 0;
      const totalScore = vScore + bestProductScore;

      if (totalScore <= 0) continue;

      const matchedProducts = scoredProducts.slice(0, 4).map(({ product }) => ({
        _id: product._id,
        name: product.name,
        price: product.price,
        stock: product.stock,
        imageUrl: product.imageUrl || '',
        category: product.category || '',
      }));

      ranked.push({
        ...vendor,
        matchedProducts,
        _score: totalScore,
      });
    }

    ranked.sort((a, b) => b._score - a._score);

    const results = ranked.map(({ _score, ...rest }) => rest);
    return res.status(200).json(results);
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/vendors/nearby?lat=&lng=&radius=5000
 * Public: returns vendors within `radius` meters using MongoDB's 2dsphere `$near` query.
 * Does not populate owner personal data (name/email).
 */
const getNearbyVendors = async (req, res, next) => {
  try {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    const radius = req.query.radius !== undefined ? Number(req.query.radius) : 5000;

    if (!isValidLngLat([lng, lat])) {
      return next(
        createHttpError(
          400,
          'Valid query params lat (-90..90) and lng (-180..180) are required',
          'INVALID_COORDINATES'
        )
      );
    }

    if (!Number.isFinite(radius) || radius <= 0) {
      return next(
        createHttpError(400, 'radius must be a positive number in meters', 'INVALID_RADIUS')
      );
    }

    const vendors = await Vendor.find({
      location: {
        $near: {
          $geometry: {
            type: 'Point',
            coordinates: [lng, lat],
          },
          $maxDistance: radius,
        },
      },
    });

    return res.status(200).json(vendors);
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/vendors/:id
 * Public: fetches a single vendor profile by ID without exposing owner email/name.
 */
const getVendorById = async (req, res, next) => {
  try {
    const vendor = await Vendor.findById(req.params.id);

    if (!vendor) {
      return next(createHttpError(404, 'Vendor not found', 'VENDOR_NOT_FOUND'));
    }

    return res.status(200).json(vendor);
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  createVendor,
  getVendors,
  getNearbyVendors,
  getVendorById,
};
