import { Product } from '../models/index.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { successResponse, createdResponse, notFoundResponse } from '../utils/ApiResponse.js';
import ApiError, {
  badRequestError,
  notFoundError,
  forbiddenError,
} from '../utils/ApiError.js';

/**
 * @desc    Get all products
 * @route   GET /api/products
 * @access  Public
 */
export const getProducts = asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 10,
    sortBy = 'createdAt',
    order = 'desc',
    category,
    minPrice,
    maxPrice,
    search,
    featured,
  } = req.query;

  // Build query
  const query = { isActive: true };

  if (category) {
    query.category = category;
  }

  if (featured === 'true') {
    query.isFeatured = true;
  }

  if (minPrice !== undefined || maxPrice !== undefined) {
    query.price = {};
    if (minPrice !== undefined) query.price.$gte = parseFloat(minPrice);
    if (maxPrice !== undefined) query.price.$lte = parseFloat(maxPrice);
  }

  if (search) {
    query.$text = { $search: search };
  }

  // Pagination
  const pageNum = parseInt(page, 10);
  const limitNum = parseInt(limit, 10);
  const skip = (pageNum - 1) * limitNum;

  // Sorting
  const sortOrder = order === 'asc' ? 1 : -1;
  const sortObj = {};
  sortObj[sortBy] = sortOrder;

  // Execute query
  const products = await Product.find(query)
    .skip(skip)
    .limit(limitNum)
    .sort(sortObj)
    .populate('createdBy', 'name');

  // Get total count
  const total = await Product.countDocuments(query);

  successResponse(res, 'Products retrieved successfully', {
    products,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      pages: Math.ceil(total / limitNum),
    },
  });
});

/**
 * @desc    Get single product
 * @route   GET /api/products/:id
 * @access  Public
 */
export const getProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id)
    .populate('createdBy', 'name')
    .populate('reviews.user', 'name avatar');

  if (!product) {
    throw notFoundError('Product not found');
  }

  successResponse(res, 'Product retrieved successfully', { product });
});

/**
 * @desc    Create new product
 * @route   POST /api/products
 * @access  Private/Seller or Admin
 */
export const createProduct = asyncHandler(async (req, res) => {
  const productData = {
    ...req.body,
    createdBy: req.user._id,
  };

  const product = await Product.create(productData);

  createdResponse(res, 'Product created successfully', { product });
});

/**
 * @desc    Update product
 * @route   PUT /api/products/:id
 * @access  Private/Seller or Admin
 */
export const updateProduct = asyncHandler(async (req, res) => {
  let product = await Product.findById(req.params.id);

  if (!product) {
    throw notFoundError('Product not found');
  }

  // Check if user is authorized to update this product
  if (
    req.user.role !== 'admin' &&
    product.createdBy.toString() !== req.user._id.toString()
  ) {
    throw forbiddenError('You are not authorized to update this product');
  }

  product = await Product.findByIdAndUpdate(
    req.params.id,
    req.body,
    {
      new: true,
      runValidators: true,
    }
  );

  successResponse(res, 'Product updated successfully', { product });
});

/**
 * @desc    Delete product
 * @route   DELETE /api/products/:id
 * @access  Private/Seller or Admin
 */
export const deleteProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);

  if (!product) {
    throw notFoundError('Product not found');
  }

  // Check if user is authorized to delete this product
  if (
    req.user.role !== 'admin' &&
    product.createdBy.toString() !== req.user._id.toString()
  ) {
    throw forbiddenError('You are not authorized to delete this product');
  }

  // Soft delete - set isActive to false
  product.isActive = false;
  await product.save();

  successResponse(res, 'Product deleted successfully');
});

/**
 * @desc    Get featured products
 * @route   GET /api/products/featured
 * @access  Public
 */
export const getFeaturedProducts = asyncHandler(async (req, res) => {
  const { limit = 10 } = req.query;

  const products = await Product.findFeatured(parseInt(limit));

  successResponse(res, 'Featured products retrieved successfully', { products });
});

/**
 * @desc    Search products
 * @route   GET /api/products/search
 * @access  Public
 */
export const searchProducts = asyncHandler(async (req, res) => {
  const { q, category, minPrice, maxPrice, sortBy, order } = req.query;

  if (!q) {
    throw badRequestError('Search query is required');
  }

  const products = await Product.search(q, {
    category,
    minPrice: minPrice ? parseFloat(minPrice) : undefined,
    maxPrice: maxPrice ? parseFloat(maxPrice) : undefined,
    sortBy,
    order,
  });

  successResponse(res, 'Search results retrieved successfully', {
    products,
    count: products.length,
  });
});

/**
 * @desc    Get products by category
 * @route   GET /api/products/category/:category
 * @access  Public
 */
export const getProductsByCategory = asyncHandler(async (req, res) => {
  const { category } = req.params;
  const { page = 1, limit = 10 } = req.query;

  const pageNum = parseInt(page, 10);
  const limitNum = parseInt(limit, 10);
  const skip = (pageNum - 1) * limitNum;

  const products = await Product.find({
    category: { $regex: category, $options: 'i' },
    isActive: true,
  })
    .skip(skip)
    .limit(limitNum)
    .sort({ createdAt: -1 });

  const total = await Product.countDocuments({
    category: { $regex: category, $options: 'i' },
    isActive: true,
  });

  successResponse(res, 'Products retrieved successfully', {
    products,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      pages: Math.ceil(total / limitNum),
    },
  });
});

/**
 * @desc    Add product review
 * @route   POST /api/products/:id/reviews
 * @access  Private
 */
export const addReview = asyncHandler(async (req, res) => {
  const { rating, comment } = req.body;
  const productId = req.params.id;

  const product = await Product.findById(productId);

  if (!product) {
    throw notFoundError('Product not found');
  }

  // Check if user already reviewed this product
  const alreadyReviewed = product.reviews.find(
    (review) => review.user.toString() === req.user._id.toString()
  );

  if (alreadyReviewed) {
    throw badRequestError('You have already reviewed this product');
  }

  // Add review
  const review = {
    user: req.user._id,
    rating: Number(rating),
    comment,
  };

  product.reviews.push(review);

  // Update ratings
  product.ratings.count = product.reviews.length;
  product.ratings.average =
    product.reviews.reduce((acc, item) => item.rating + acc, 0) /
    product.reviews.length;

  await product.save();

  successResponse(res, 'Review added successfully', { product });
});

/**
 * @desc    Update product inventory
 * @route   PUT /api/products/:id/inventory
 * @access  Private/Seller or Admin
 */
export const updateInventory = asyncHandler(async (req, res) => {
  const { quantity, lowStockThreshold } = req.body;

  const product = await Product.findById(req.params.id);

  if (!product) {
    throw notFoundError('Product not found');
  }

  // Check authorization
  if (
    req.user.role !== 'admin' &&
    product.createdBy.toString() !== req.user._id.toString()
  ) {
    throw forbiddenError('You are not authorized to update this product');
  }

  if (quantity !== undefined) {
    product.inventory.quantity = quantity;
  }
  if (lowStockThreshold !== undefined) {
    product.inventory.lowStockThreshold = lowStockThreshold;
  }

  await product.save();

  successResponse(res, 'Inventory updated successfully', { product });
});

/**
 * @desc    Get all categories
 * @route   GET /api/products/categories/all
 * @access  Public
 */
export const getCategories = asyncHandler(async (req, res) => {
  const categories = await Product.distinct('category', { isActive: true });

  successResponse(res, 'Categories retrieved successfully', { categories });
});
