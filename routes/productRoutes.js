import express from 'express';
import { productController } from '../controllers/index.js';
import { authenticate, sellerOrAdmin, optionalAuth } from '../middleware/auth.js';
import {
  validateProduct,
  validateObjectId,
  validatePagination,
} from '../middleware/validator.js';

const router = express.Router();

/**
 * @route   GET /api/products
 * @desc    Get all products
 * @access  Public
 */
router.get('/', validatePagination, productController.getProducts);

/**
 * @route   GET /api/products/featured
 * @desc    Get featured products
 * @access  Public
 */
router.get('/featured', productController.getFeaturedProducts);

/**
 * @route   GET /api/products/search
 * @desc    Search products
 * @access  Public
 */
router.get('/search', productController.searchProducts);

/**
 * @route   GET /api/products/categories/all
 * @desc    Get all categories
 * @access  Public
 */
router.get('/categories/all', productController.getCategories);

/**
 * @route   GET /api/products/category/:category
 * @desc    Get products by category
 * @access  Public
 */
router.get('/category/:category', validatePagination, productController.getProductsByCategory);

/**
 * @route   GET /api/products/:id
 * @desc    Get single product
 * @access  Public
 */
router.get('/:id', validateObjectId, productController.getProduct);

/**
 * @route   POST /api/products/:id/reviews
 * @desc    Add product review
 * @access  Private
 */
router.post('/:id/reviews', authenticate, validateObjectId, productController.addReview);

// Protected routes (Seller or Admin only)
router.use(authenticate, sellerOrAdmin);

/**
 * @route   POST /api/products
 * @desc    Create new product
 * @access  Private/Seller or Admin
 */
router.post('/', validateProduct, productController.createProduct);

/**
 * @route   PUT /api/products/:id
 * @desc    Update product
 * @access  Private/Seller or Admin
 */
router.put('/:id', validateObjectId, productController.updateProduct);

/**
 * @route   DELETE /api/products/:id
 * @desc    Delete product
 * @access  Private/Seller or Admin
 */
router.delete('/:id', validateObjectId, productController.deleteProduct);

/**
 * @route   PUT /api/products/:id/inventory
 * @desc    Update product inventory
 * @access  Private/Seller or Admin
 */
router.put('/:id/inventory', validateObjectId, productController.updateInventory);

export default router;
