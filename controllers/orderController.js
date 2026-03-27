import { Order, Product, Cart } from '../models/index.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { successResponse, createdResponse } from '../utils/ApiResponse.js';
import ApiError, {
  badRequestError,
  notFoundError,
  forbiddenError,
} from '../utils/ApiError.js';

/**
 * @desc    Create new order
 * @route   POST /api/orders
 * @access  Private
 */
export const createOrder = asyncHandler(async (req, res) => {
  const {
    orderItems,
    shippingAddress,
    paymentInfo,
    taxPrice,
    shippingPrice,
    couponCode,
  } = req.body;

  if (!orderItems || orderItems.length === 0) {
    throw badRequestError('No order items provided');
  }

  // Validate products and calculate prices
  let itemsPrice = 0;
  const validatedItems = [];

  for (const item of orderItems) {
    const product = await Product.findById(item.product);

    if (!product) {
      throw notFoundError(`Product not found: ${item.product}`);
    }

    if (!product.isActive) {
      throw badRequestError(`Product is no longer available: ${product.name}`);
    }

    if (product.inventory.quantity < item.quantity) {
      throw badRequestError(
        `Insufficient stock for ${product.name}. Available: ${product.inventory.quantity}`
      );
    }

    const itemTotal = product.price * item.quantity;
    itemsPrice += itemTotal;

    validatedItems.push({
      product: product._id,
      name: product.name,
      image: product.images[0]?.url || '',
      price: product.price,
      quantity: item.quantity,
      variant: item.variant || null,
    });

    // Update inventory
    product.inventory.quantity -= item.quantity;
    await product.save();
  }

  // Calculate totals
  const discountAmount = req.body.discountAmount || 0;
  const calculatedTax = taxPrice || itemsPrice * 0.18; // 18% default tax
  const calculatedShipping = shippingPrice || (itemsPrice > 500 ? 0 : 50); // Free shipping over 500
  const totalPrice = itemsPrice + calculatedTax + calculatedShipping - discountAmount;

  // Create order
  const order = await Order.create({
    user: req.user._id,
    orderItems: validatedItems,
    shippingAddress,
    paymentInfo,
    itemsPrice,
    taxPrice: calculatedTax,
    shippingPrice: calculatedShipping,
    discountAmount,
    totalPrice,
    couponCode,
    statusHistory: [{ status: 'pending', note: 'Order created' }],
  });

  // Clear user's cart after successful order
  await Cart.findOneAndUpdate(
    { user: req.user._id },
    { items: [], couponCode: null, discountAmount: 0 }
  );

  createdResponse(res, 'Order created successfully', { order });
});

/**
 * @desc    Get user's orders
 * @route   GET /api/orders/my-orders
 * @access  Private
 */
export const getMyOrders = asyncHandler(async (req, res) => {
  const { page = 1, limit = 10, status } = req.query;

  const orders = await Order.getUserOrders(req.user._id, {
    status,
    page: parseInt(page, 10),
    limit: parseInt(limit, 10),
  });

  const total = await Order.countDocuments({
    user: req.user._id,
    ...(status && { orderStatus: status }),
  });

  successResponse(res, 'Orders retrieved successfully', {
    orders,
    pagination: {
      page: parseInt(page, 10),
      limit: parseInt(limit, 10),
      total,
      pages: Math.ceil(total / parseInt(limit, 10)),
    },
  });
});

/**
 * @desc    Get single order
 * @route   GET /api/orders/:id
 * @access  Private
 */
export const getOrder = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id)
    .populate('user', 'name email')
    .populate('orderItems.product', 'name images');

  if (!order) {
    throw notFoundError('Order not found');
  }

  // Check if user is authorized to view this order
  if (
    order.user._id.toString() !== req.user._id.toString() &&
    req.user.role !== 'admin'
  ) {
    throw forbiddenError('You are not authorized to view this order');
  }

  successResponse(res, 'Order retrieved successfully', { order });
});

/**
 * @desc    Update order status
 * @route   PUT /api/orders/:id/status
 * @access  Private/Admin
 */
export const updateOrderStatus = asyncHandler(async (req, res) => {
  const { status, note } = req.body;

  const validStatuses = ['pending', 'processing', 'shipped', 'delivered', 'cancelled', 'returned'];

  if (!validStatuses.includes(status)) {
    throw badRequestError('Invalid order status');
  }

  const order = await Order.findById(req.params.id);

  if (!order) {
    throw notFoundError('Order not found');
  }

  await order.updateStatus(status, note);

  successResponse(res, 'Order status updated successfully', { order });
});

/**
 * @desc    Update payment status
 * @route   PUT /api/orders/:id/payment
 * @access  Private
 */
export const updatePaymentStatus = asyncHandler(async (req, res) => {
  const { status, transactionId } = req.body;

  const order = await Order.findById(req.params.id);

  if (!order) {
    throw notFoundError('Order not found');
  }

  // Only order owner or admin can update payment
  if (
    order.user.toString() !== req.user._id.toString() &&
    req.user.role !== 'admin'
  ) {
    throw forbiddenError('You are not authorized to update this order');
  }

  order.paymentInfo.status = status;
  if (transactionId) {
    order.paymentInfo.transactionId = transactionId;
  }

  if (status === 'completed') {
    order.isPaid = true;
    order.paidAt = new Date();
    order.paymentInfo.paidAt = new Date();
  }

  await order.save();

  successResponse(res, 'Payment status updated successfully', { order });
});

/**
 * @desc    Cancel order
 * @route   PUT /api/orders/:id/cancel
 * @access  Private
 */
export const cancelOrder = asyncHandler(async (req, res) => {
  const { reason } = req.body;

  const order = await Order.findById(req.params.id);

  if (!order) {
    throw notFoundError('Order not found');
  }

  // Only order owner or admin can cancel
  if (
    order.user.toString() !== req.user._id.toString() &&
    req.user.role !== 'admin'
  ) {
    throw forbiddenError('You are not authorized to cancel this order');
  }

  // Can only cancel pending or processing orders
  if (!['pending', 'processing'].includes(order.orderStatus)) {
    throw badRequestError('Order cannot be cancelled at this stage');
  }

  // Restore inventory
  for (const item of order.orderItems) {
    const product = await Product.findById(item.product);
    if (product) {
      product.inventory.quantity += item.quantity;
      await product.save();
    }
  }

  await order.updateStatus('cancelled', reason || 'Order cancelled by user');

  successResponse(res, 'Order cancelled successfully', { order });
});

/**
 * @desc    Get all orders (Admin only)
 * @route   GET /api/orders
 * @access  Private/Admin
 */
export const getAllOrders = asyncHandler(async (req, res) => {
  const { page = 1, limit = 10, status, startDate, endDate } = req.query;

  const query = {};

  if (status) {
    query.orderStatus = status;
  }

  if (startDate || endDate) {
    query.createdAt = {};
    if (startDate) query.createdAt.$gte = new Date(startDate);
    if (endDate) query.createdAt.$lte = new Date(endDate);
  }

  const pageNum = parseInt(page, 10);
  const limitNum = parseInt(limit, 10);
  const skip = (pageNum - 1) * limitNum;

  const orders = await Order.find(query)
    .populate('user', 'name email')
    .skip(skip)
    .limit(limitNum)
    .sort({ createdAt: -1 });

  const total = await Order.countDocuments(query);

  // Calculate total sales
  const salesStats = await Order.aggregate([
    { $match: { orderStatus: { $nin: ['cancelled', 'returned'] } } },
    {
      $group: {
        _id: null,
        totalSales: { $sum: '$totalPrice' },
        totalOrders: { $sum: 1 },
      },
    },
  ]);

  successResponse(res, 'Orders retrieved successfully', {
    orders,
    stats: salesStats[0] || { totalSales: 0, totalOrders: 0 },
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      pages: Math.ceil(total / limitNum),
    },
  });
});

/**
 * @desc    Update order tracking
 * @route   PUT /api/orders/:id/tracking
 * @access  Private/Admin
 */
export const updateTracking = asyncHandler(async (req, res) => {
  const { trackingNumber, trackingUrl } = req.body;

  const order = await Order.findById(req.params.id);

  if (!order) {
    throw notFoundError('Order not found');
  }

  order.trackingNumber = trackingNumber;
  order.trackingUrl = trackingUrl;

  await order.save();

  successResponse(res, 'Tracking information updated successfully', { order });
});

/**
 * @desc    Get order statistics (Admin only)
 * @route   GET /api/orders/stats/overview
 * @access  Private/Admin
 */
export const getOrderStats = asyncHandler(async (req, res) => {
  const { startDate, endDate } = req.query;

  const dateFilter = {};
  if (startDate) dateFilter.$gte = new Date(startDate);
  if (endDate) dateFilter.$lte = new Date(endDate);

  const matchStage = Object.keys(dateFilter).length > 0
    ? { createdAt: dateFilter }
    : {};

  const stats = await Order.aggregate([
    { $match: matchStage },
    {
      $group: {
        _id: null,
        totalOrders: { $sum: 1 },
        totalSales: { $sum: '$totalPrice' },
        averageOrderValue: { $avg: '$totalPrice' },
        pendingOrders: {
          $sum: { $cond: [{ $eq: ['$orderStatus', 'pending'] }, 1, 0] },
        },
        processingOrders: {
          $sum: { $cond: [{ $eq: ['$orderStatus', 'processing'] }, 1, 0] },
        },
        shippedOrders: {
          $sum: { $cond: [{ $eq: ['$orderStatus', 'shipped'] }, 1, 0] },
        },
        deliveredOrders: {
          $sum: { $cond: [{ $eq: ['$orderStatus', 'delivered'] }, 1, 0] },
        },
        cancelledOrders: {
          $sum: { $cond: [{ $eq: ['$orderStatus', 'cancelled'] }, 1, 0] },
        },
      },
    },
  ]);

  successResponse(res, 'Order statistics retrieved successfully', {
    stats: stats[0] || {
      totalOrders: 0,
      totalSales: 0,
      averageOrderValue: 0,
      pendingOrders: 0,
      processingOrders: 0,
      shippedOrders: 0,
      deliveredOrders: 0,
      cancelledOrders: 0,
    },
  });
});
