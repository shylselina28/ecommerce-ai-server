import express from 'express';
import { cartController } from '../controllers/index.js';
import { authenticate } from '../middleware/auth.js';
import { validateCartItem } from '../middleware/validator.js';

const router = express.Router();

// All cart routes require authentication
router.use(authenticate);

/**
 * @route   GET /api/cart
 * @desc    Get user's cart
 * @access  Private
 */
router.get('/', cartController.getCart);

/**
 * @route   POST /api/cart/items
 * @desc    Add item to cart
 * @access  Private
 */
router.post('/items', validateCartItem, cartController.addToCart);

/**
 * @route   PUT /api/cart/items/:productId
 * @desc    Update cart item quantity
 * @access  Private
 */
router.put('/items/:productId', cartController.updateCartItem);

/**
 * @route   DELETE /api/cart/items/:productId
 * @desc    Remove item from cart
 * @access  Private
 */
router.delete('/items/:productId', cartController.removeFromCart);

/**
 * @route   DELETE /api/cart
 * @desc    Clear cart
 * @access  Private
 */
router.delete('/', cartController.clearCart);

/**
 * @route   POST /api/cart/coupon
 * @desc    Apply coupon to cart
 * @access  Private
 */
router.post('/coupon', cartController.applyCoupon);

/**
 * @route   DELETE /api/cart/coupon
 * @desc    Remove coupon from cart
 * @access  Private
 */
router.delete('/coupon', cartController.removeCoupon);

/**
 * @route   POST /api/cart/sync
 * @desc    Sync cart (merge guest cart)
 * @access  Private
 */
router.post('/sync', cartController.syncCart);

/**
 * @route   GET /api/cart/validate
 * @desc    Validate cart (check stock)
 * @access  Private
 */
router.get('/validate', cartController.validateCart);

export default router;
