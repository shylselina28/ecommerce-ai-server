import express from 'express';
import { userController } from '../controllers/index.js';
import { authenticate, adminOnly } from '../middleware/auth.js';
import { validateObjectId, validatePagination } from '../middleware/validator.js';

const router = express.Router();

// All routes require authentication
router.use(authenticate);

/**
 * @route   GET /api/users/addresses
 * @desc    Get user addresses
 * @access  Private
 */
router.get('/addresses', userController.getAddresses);

/**
 * @route   POST /api/users/address
 * @desc    Add new address
 * @access  Private
 */
router.post('/address', userController.addAddress);

/**
 * @route   PUT /api/users/address/:addressId
 * @desc    Update address
 * @access  Private
 */
router.put('/address/:addressId', userController.updateAddress);

/**
 * @route   DELETE /api/users/address/:addressId
 * @desc    Delete address
 * @access  Private
 */
router.delete('/address/:addressId', userController.deleteAddress);

/**
 * @route   GET /api/users/wishlist
 * @desc    Get user wishlist
 * @access  Private
 */
router.get('/wishlist', userController.getWishlist);

/**
 * @route   POST /api/users/wishlist/:productId
 * @desc    Toggle product in wishlist (add/remove)
 * @access  Private
 */
router.post('/wishlist/:productId', userController.toggleWishlist);

// Admin only routes
router.use(adminOnly);

/**
 * @route   GET /api/users
 * @desc    Get all users
 * @access  Private/Admin
 */
router.get('/', validatePagination, userController.getAllUsers);

/**
 * @route   GET /api/users/:id
 * @desc    Get single user
 * @access  Private/Admin
 */
router.get('/:id', validateObjectId, userController.getUserById);

/**
 * @route   POST /api/users
 * @desc    Create new user
 * @access  Private/Admin
 */
router.post('/', userController.createUser);

/**
 * @route   PUT /api/users/:id
 * @desc    Update user
 * @access  Private/Admin
 */
router.put('/:id', validateObjectId, userController.updateUser);

/**
 * @route   DELETE /api/users/:id
 * @desc    Delete user
 * @access  Private/Admin
 */
router.delete('/:id', validateObjectId, userController.deleteUser);

export default router;
