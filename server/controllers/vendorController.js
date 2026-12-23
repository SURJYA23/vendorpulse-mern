const Vendor = require('../models/Vendor');
const { createHttpError } = require('../middleware/errorHandler');

// Escape regex metacharacters so user search terms cannot break RegExp parsing
const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * POST /api/vendors
 * Vendor-only: creates a new shop linked to the authenticated vendor user.
 */
const createVendor = async (req, res, next) => {
  try {
    const { shopName, category, address, location, lat, lng } = req.body;

    if (!shopName || !category || !address) {
      return next(
        createHttpError(
          400,
          'shopName, category, and address are required',
          'MISSING_FIELDS'
        )
      );
    }

    // Accept either GeoJSON location ({ type: 'Point', coordinates: [lng, lat] }) or lat/lng fields
    let geoLocation = location;
    if (!geoLocation && lat !== undefined && lng !== undefined) {
      geoLocation = {
        type: 'Point',
        coordinates: [Number(lng), Number(lat)],
      };
    }

    if (!geoLocation || !Array.isArray(geoLocation.coordinates)) {
      return next(
        createHttpError(
          400,
          'Valid location coordinates [lng, lat] are required',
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
        coordinates: [
          Number(geoLocation.coordinates[0]),
          Number(geoLocation.coordinates[1]),
        ],
      },
    });

    return res.status(201).json(vendor);
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/vendors
 * Public: lists vendors with optional ?category= and ?search= query filters.
 */
const getVendors = async (req, res, next) => {
  try {
    const { category, search } = req.query;
    const filter = {};

    if (category && category.trim()) {
      filter.category = new RegExp(`^${escapeRegex(category.trim())}$`, 'i');
    }

    if (search && search.trim()) {
      const pattern = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [
        { shopName: pattern },
        { category: pattern },
        { address: pattern },
      ];
    }

    const vendors = await Vendor.find(filter)
      .populate('ownerId', 'name email')
      .sort({ createdAt: -1 });

    return res.status(200).json(vendors);
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/vendors/nearby?lat=&lng=&radius=5000
 * Public: returns vendors within `radius` meters using MongoDB's 2dsphere `$near` query.
 */
const getNearbyVendors = async (req, res, next) => {
  try {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    const radius = req.query.radius !== undefined ? Number(req.query.radius) : 5000;

    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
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

    // GeoJSON stores coordinates in [longitude, latitude] order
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
    }).populate('ownerId', 'name email');

    return res.status(200).json(vendors);
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/vendors/:id
 * Public: fetches a single vendor profile by ID.
 */
const getVendorById = async (req, res, next) => {
  try {
    const vendor = await Vendor.findById(req.params.id).populate('ownerId', 'name email');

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
