import express from 'express';
import { orderController } from '../controllers/index.js';
import { authenticate, adminOnly } from '../middleware/auth.js';
import {
  validateOrder,
  validateObjectId,
  validatePagination,
} from '../middleware/validator.js';

const router = express.Router();

// All order routes require authentication
router.use(authenticate);

/**
 * @route   POST /api/orders
 * @desc    Create new order
 * @access  Private
 */
router.post('/', validateOrder, orderController.createOrder);

/**
 * @route   GET /api/orders/my-orders
 * @desc    Get user's orders
 * @access  Private
 */
router.get('/my-orders', validatePagination, orderController.getMyOrders);

/**
 * @route   GET /api/orders/:id
 * @desc    Get single order
 * @access  Private
 */
router.get('/:id', validateObjectId, orderController.getOrder);

/**
 * @route   PUT /api/orders/:id/payment
 * @desc    Update payment status
 * @access  Private
 */
router.put('/:id/payment', validateObjectId, orderController.updatePaymentStatus);

/**
 * @route   PUT /api/orders/:id/cancel
 * @desc    Cancel order
 * @access  Private
 */
router.put('/:id/cancel', validateObjectId, orderController.cancelOrder);

// Admin only routes
router.use(adminOnly);

/**
 * @route   GET /api/orders
 * @desc    Get all orders
 * @access  Private/Admin
 */
router.get('/', validatePagination, orderController.getAllOrders);

/**
 * @route   PUT /api/orders/:id/status
 * @desc    Update order status
 * @access  Private/Admin
 */
router.put('/:id/status', validateObjectId, orderController.updateOrderStatus);

/**
 * @route   PUT /api/orders/:id/tracking
 * @desc    Update order tracking
 * @access  Private/Admin
 */
router.put('/:id/tracking', validateObjectId, orderController.updateTracking);

/**
 * @route   GET /api/orders/stats/overview
 * @desc    Get order statistics
 * @access  Private/Admin
 */
router.get('/stats/overview', orderController.getOrderStats);

export default router;
