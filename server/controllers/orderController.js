const mongoose = require('mongoose');
const Order = require('../models/Order');
const Product = require('../models/Product');
const Vendor = require('../models/Vendor');
const { createHttpError } = require('../middleware/errorHandler');

// Explicit Blinkit-style forward-only state machine
const ALLOWED_STATUS_TRANSITIONS = {
  order_received: ['packing', 'cancelled'],
  packing: ['ready_for_pickup', 'cancelled'],
  ready_for_pickup: ['out_for_delivery'],
  out_for_delivery: ['delivered'],
  delivered: [],
  cancelled: [],
};

const CANCELLABLE_STATUSES = ['order_received', 'packing'];

const STATUS_TO_STEP = {
  order_received: 0,
  packing: 1,
  ready_for_pickup: 2,
  out_for_delivery: 3,
  delivered: 4,
};

const VALID_PAYMENT_METHODS = ['UPI', 'Card', 'COD'];

/**
 * Restores product stock atomically within a MongoDB transaction session.
 */
const restoreStock = async (items, session) => {
  await Promise.all(
    items.map((item) =>
      Product.findByIdAndUpdate(
        item.productId,
        { $inc: { stock: item.quantity } },
        { session }
      )
    )
  );
};

/**
 * POST /api/orders
 * Customer only: verifies stock, decrements inventory atomically inside a
 * MongoDB transaction, computes totalAmount strictly on the server from DB prices,
 * and persists paymentMethod, deliveryAddress, and fulfillmentStep.
 */
const createOrder = async (req, res, next) => {
  const { vendorId, items, paymentMethod, deliveryAddress } = req.body;

  if (!vendorId || !Array.isArray(items) || items.length === 0) {
    return next(
      createHttpError(
        400,
        'vendorId and a non-empty items array are required',
        'INVALID_ORDER'
      )
    );
  }

  const normalizedPayment =
    paymentMethod === undefined ? 'UPI' : String(paymentMethod).trim();
  if (!VALID_PAYMENT_METHODS.includes(normalizedPayment)) {
    return next(
      createHttpError(
        400,
        `Invalid paymentMethod. Allowed: ${VALID_PAYMENT_METHODS.join(', ')}`,
        'INVALID_PAYMENT_METHOD'
      )
    );
  }

  if (deliveryAddress !== undefined && typeof deliveryAddress !== 'string') {
    return next(
      createHttpError(400, 'deliveryAddress must be a string', 'INVALID_ADDRESS')
    );
  }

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

  const session = await mongoose.startSession();
  try {
    let createdOrder = null;

    await session.withTransaction(async () => {
      const vendor = await Vendor.findById(vendorId).session(session);
      if (!vendor) {
        throw createHttpError(404, 'Vendor not found', 'VENDOR_NOT_FOUND');
      }

      const orderItems = [];
      let totalAmount = 0;

      for (const [productId, quantity] of qtyByProduct.entries()) {
        const updatedProduct = await Product.findOneAndUpdate(
          {
            _id: productId,
            vendorId,
            stock: { $gte: quantity },
          },
          { $inc: { stock: -quantity } },
          { returnDocument: 'after', session }
        );

        if (!updatedProduct) {
          const exists = await Product.findById(productId).session(session);
          if (!exists || exists.vendorId.toString() !== String(vendorId)) {
            throw createHttpError(
              404,
              `Product ${productId} not found for this vendor`,
              'PRODUCT_NOT_FOUND'
            );
          }

          throw createHttpError(
            400,
            `Insufficient stock for "${exists.name}". Available: ${exists.stock}`,
            'INSUFFICIENT_STOCK'
          );
        }

        orderItems.push({
          productId: updatedProduct._id,
          name: updatedProduct.name,
          quantity,
          price: updatedProduct.price,
        });

        totalAmount += updatedProduct.price * quantity;
      }

      totalAmount = Math.round(totalAmount * 100) / 100;

      const [order] = await Order.create(
        [
          {
            customerId: req.user.id,
            vendorId,
            items: orderItems,
            totalAmount,
            paymentMethod: normalizedPayment,
            deliveryAddress: deliveryAddress ? deliveryAddress.trim() : '',
            fulfillmentStep: 0,
            status: 'order_received',
          },
        ],
        { session }
      );

      createdOrder = order;
    });

    return res.status(201).json(createdOrder);
  } catch (err) {
    return next(err);
  } finally {
    await session.endSession();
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
 * Vendor owner only: performs a forward-only conditional status update inside a
 * MongoDB transaction. Cancellation and stock restoration execute atomically.
 */
const updateOrderStatus = async (req, res, next) => {
  const { status, cancellationReason } = req.body;

  if (!status || typeof status !== 'string') {
    return next(createHttpError(400, 'status is required', 'MISSING_STATUS'));
  }

  const session = await mongoose.startSession();
  try {
    let resultOrder = null;

    await session.withTransaction(async () => {
      const existing = await Order.findById(req.params.id).session(session);
      if (!existing) {
        throw createHttpError(404, 'Order not found', 'ORDER_NOT_FOUND');
      }

      const vendor = await Vendor.findById(existing.vendorId).session(session);
      if (!vendor || vendor.ownerId.toString() !== req.user.id) {
        throw createHttpError(
          403,
          'You do not have permission to update this order',
          'NOT_ORDER_VENDOR'
        );
      }

      if (status === 'cancelled' && !CANCELLABLE_STATUSES.includes(existing.status)) {
        throw createHttpError(
          400,
          'Order can no longer be cancelled after packing is completed.',
          'CANCELLATION_NOT_ALLOWED'
        );
      }

      const allowedNext = ALLOWED_STATUS_TRANSITIONS[existing.status] || [];
      if (!allowedNext.includes(status)) {
        throw createHttpError(
          400,
          `Cannot transition order status from "${existing.status}" to "${status}"`,
          'INVALID_STATUS_TRANSITION'
        );
      }

      const updateFields = { status };
      if (status in STATUS_TO_STEP) {
        updateFields.fulfillmentStep = STATUS_TO_STEP[status];
      }
      if (status === 'cancelled') {
        updateFields.cancelledAt = new Date();
        updateFields.cancellationReason =
          typeof cancellationReason === 'string' ? cancellationReason.trim() : '';
      }

      const updated = await Order.findOneAndUpdate(
        {
          _id: existing._id,
          vendorId: vendor._id,
          status: existing.status,
        },
        { $set: updateFields },
        { returnDocument: 'after', session }
      );

      if (!updated) {
        throw createHttpError(
          409,
          'Order was modified concurrently. Please refresh and try again.',
          'ORDER_CONFLICT'
        );
      }

      if (status === 'cancelled') {
        await restoreStock(updated.items, session);
      }

      resultOrder = updated;
    });

    return res.status(200).json(resultOrder);
  } catch (err) {
    return next(err);
  } finally {
    await session.endSession();
  }
};

/**
 * PATCH /api/orders/:id/cancel
 * Customer (order owner) or Vendor (shop owner) can cancel ONLY while
 * order status is `order_received` or `packing`. Runs atomically inside a
 * MongoDB transaction and restores Product stock.
 */
const cancelOrder = async (req, res, next) => {
  const { cancellationReason } = req.body || {};

  const session = await mongoose.startSession();
  try {
    let resultOrder = null;

    await session.withTransaction(async () => {
      const existing = await Order.findById(req.params.id).session(session);
      if (!existing) {
        throw createHttpError(404, 'Order not found', 'ORDER_NOT_FOUND');
      }

      const isCustomerOwner =
        req.user.role === 'customer' && existing.customerId.toString() === req.user.id;

      let isVendorOwner = false;
      if (req.user.role === 'vendor') {
        const vendor = await Vendor.findById(existing.vendorId).session(session);
        isVendorOwner = Boolean(vendor && vendor.ownerId.toString() === req.user.id);
      }

      if (!isCustomerOwner && !isVendorOwner) {
        throw createHttpError(
          403,
          'You do not have permission to cancel this order.',
          'NOT_ORDER_OWNER'
        );
      }

      if (!CANCELLABLE_STATUSES.includes(existing.status)) {
        throw createHttpError(
          400,
          'Order can no longer be cancelled after packing is completed.',
          'CANCELLATION_NOT_ALLOWED'
        );
      }

      const updated = await Order.findOneAndUpdate(
        {
          _id: existing._id,
          status: existing.status,
        },
        {
          $set: {
            status: 'cancelled',
            cancelledAt: new Date(),
            cancellationReason:
              typeof cancellationReason === 'string' ? cancellationReason.trim() : '',
          },
        },
        { returnDocument: 'after', session }
      );

      if (!updated) {
        throw createHttpError(
          409,
          'Order was modified concurrently. Please refresh and try again.',
          'ORDER_CONFLICT'
        );
      }

      await restoreStock(updated.items, session);
      resultOrder = updated;
    });

    return res.status(200).json(resultOrder);
  } catch (err) {
    return next(err);
  } finally {
    await session.endSession();
  }
};

module.exports = {
  createOrder,
  getMyOrders,
  updateOrderStatus,
  cancelOrder,
};
