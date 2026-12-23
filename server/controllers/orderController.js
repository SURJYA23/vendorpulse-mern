const Order = require('../models/Order');
const Product = require('../models/Product');
const Vendor = require('../models/Vendor');
const { createHttpError } = require('../middleware/errorHandler');

// Explicit state machine so vendors cannot jump backwards or mutate completed orders
const ALLOWED_STATUS_TRANSITIONS = {
  pending: ['accepted', 'cancelled'],
  accepted: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
};

/**
 * Restores product stock after a failed order placement or order cancellation.
 */
const restoreStock = async (items) => {
  await Promise.all(
    items.map((item) =>
      Product.findByIdAndUpdate(item.productId, {
        $inc: { stock: item.quantity },
      })
    )
  );
};

/**
 * POST /api/orders
 * Customer only: verifies stock, decrements inventory atomically,
 * computes totalAmount strictly on the server from DB prices, and creates the order.
 */
const createOrder = async (req, res, next) => {
  const decrementedItems = [];

  try {
    const { vendorId, items } = req.body;

    if (!vendorId || !Array.isArray(items) || items.length === 0) {
      return next(
        createHttpError(
          400,
          'vendorId and a non-empty items array are required',
          'INVALID_ORDER'
        )
      );
    }

    const vendor = await Vendor.findById(vendorId);
    if (!vendor) {
      return next(createHttpError(404, 'Vendor not found', 'VENDOR_NOT_FOUND'));
    }

    // Aggregate duplicate productId entries so stock is checked against the true combined quantity
    const qtyByProduct = new Map();
    for (const item of items) {
      const qty = Number(item.quantity);
      if (!item.productId || !Number.isInteger(qty) || qty < 1) {
        return next(
          createHttpError(
            400,
            'Each item must include a valid productId and positive integer quantity',
            'INVALID_ITEM'
          )
        );
      }

      const key = String(item.productId);
      qtyByProduct.set(key, (qtyByProduct.get(key) || 0) + qty);
    }

    const orderItems = [];
    let totalAmount = 0;

    for (const [productId, quantity] of qtyByProduct.entries()) {
      // Atomic conditional decrement prevents race conditions (overselling) under concurrent requests
      const updatedProduct = await Product.findOneAndUpdate(
        {
          _id: productId,
          vendorId,
          stock: { $gte: quantity },
        },
        { $inc: { stock: -quantity } },
        { returnDocument: 'after' }
      );

      if (!updatedProduct) {
        // Distinguish between missing product, wrong vendor, and insufficient stock
        const exists = await Product.findById(productId);
        if (!exists || exists.vendorId.toString() !== String(vendorId)) {
          await restoreStock(decrementedItems);
          return next(
            createHttpError(
              404,
              `Product ${productId} not found for this vendor`,
              'PRODUCT_NOT_FOUND'
            )
          );
        }

        await restoreStock(decrementedItems);
        return next(
          createHttpError(
            400,
            `Insufficient stock for "${exists.name}". Available: ${exists.stock}`,
            'INSUFFICIENT_STOCK'
          )
        );
      }

      decrementedItems.push({ productId: updatedProduct._id, quantity });

      orderItems.push({
        productId: updatedProduct._id,
        name: updatedProduct.name,
        quantity,
        price: updatedProduct.price,
      });

      totalAmount += updatedProduct.price * quantity;
    }

    // Round to 2 decimal places to avoid floating-point artifacts
    totalAmount = Math.round(totalAmount * 100) / 100;

    const order = await Order.create({
      customerId: req.user.id,
      vendorId,
      items: orderItems,
      totalAmount,
      status: 'pending',
    });

    return res.status(201).json(order);
  } catch (err) {
    // Roll back any stock already decremented if a later query or Order.create fails
    if (decrementedItems.length > 0) {
      await restoreStock(decrementedItems).catch((rollbackErr) => {
        console.error('Stock rollback failed:', rollbackErr.message);
      });
    }
    return next(err);
  }
};

/**
 * GET /api/orders/my
 * Authenticated: customers receive their own orders; vendors receive orders for all shops they own.
 */
const getMyOrders = async (req, res, next) => {
  try {
    if (req.user.role === 'vendor') {
      const ownedVendors = await Vendor.find({ ownerId: req.user.id }).select('_id');
      const vendorIds = ownedVendors.map((v) => v._id);

      const orders = await Order.find({ vendorId: { $in: vendorIds } })
        .populate('customerId', 'name email')
        .populate('vendorId', 'shopName category address')
        .populate('items.productId', 'imageUrl category')
        .sort({ createdAt: -1 });

      return res.status(200).json(orders);
    }

    const orders = await Order.find({ customerId: req.user.id })
      .populate('vendorId', 'shopName category address')
      .populate('items.productId', 'imageUrl category')
      .sort({ createdAt: -1 });

    return res.status(200).json(orders);
  } catch (err) {
    return next(err);
  }
};

/**
 * PATCH /api/orders/:id/status
 * Vendor owner only: advances order status (pending -> accepted -> completed, or cancelled).
 */
const updateOrderStatus = async (req, res, next) => {
  try {
    const { status } = req.body;

    if (!status) {
      return next(createHttpError(400, 'status is required', 'MISSING_STATUS'));
    }

    const order = await Order.findById(req.params.id);
    if (!order) {
      return next(createHttpError(404, 'Order not found', 'ORDER_NOT_FOUND'));
    }

    const vendor = await Vendor.findById(order.vendorId);
    if (!vendor || vendor.ownerId.toString() !== req.user.id) {
      return next(
        createHttpError(
          403,
          'You do not have permission to update this order',
          'NOT_ORDER_VENDOR'
        )
      );
    }

    const allowedNext = ALLOWED_STATUS_TRANSITIONS[order.status] || [];
    if (!allowedNext.includes(status)) {
      return next(
        createHttpError(
          400,
          `Cannot transition order status from "${order.status}" to "${status}"`,
          'INVALID_STATUS_TRANSITION'
        )
      );
    }

    order.status = status;
    await order.save();

    // Return reserved items back to inventory when an order is cancelled
    if (status === 'cancelled') {
      await restoreStock(order.items);
    }

    return res.status(200).json(order);
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  createOrder,
  getMyOrders,
  updateOrderStatus,
};
