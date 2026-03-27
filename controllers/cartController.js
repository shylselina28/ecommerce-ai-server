import { Cart, Product } from '../models/index.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { successResponse, createdResponse } from '../utils/ApiResponse.js';
import ApiError, {
  badRequestError,
  notFoundError,
} from '../utils/ApiError.js';

/**
 * @desc    Get user's cart
 * @route   GET /api/cart
 * @access  Private
 */
export const getCart = asyncHandler(async (req, res) => {
  const cart = await Cart.getOrCreateCart(req.user._id);
  const cartDetails = await cart.getCartDetails();

  successResponse(res, 'Cart retrieved successfully', cartDetails);
});

/**
 * @desc    Add item to cart
 * @route   POST /api/cart/items
 * @access  Private
 */
export const addToCart = asyncHandler(async (req, res) => {
  const { productId, quantity = 1, variant } = req.body;

  // Validate product exists and is active
  const product = await Product.findOne({ _id: productId, isActive: true });

  if (!product) {
    throw notFoundError('Product not found or unavailable');
  }

  // Check stock availability
  if (product.inventory.quantity < quantity) {
    throw badRequestError('Insufficient stock available');
  }

  // Get or create cart
  const cart = await Cart.getOrCreateCart(req.user._id);

  // Add item to cart
  await cart.addItem(productId, quantity, variant);

  // Get updated cart details
  const cartDetails = await cart.getCartDetails();

  createdResponse(res, 'Item added to cart', cartDetails);
});

/**
 * @desc    Update cart item quantity
 * @route   PUT /api/cart/items/:productId
 * @access  Private
 */
export const updateCartItem = asyncHandler(async (req, res) => {
  const { productId } = req.params;
  const { quantity, variant } = req.body;

  if (quantity === undefined || quantity < 0) {
    throw badRequestError('Valid quantity is required');
  }

  // Check product stock if quantity > 0
  if (quantity > 0) {
    const product = await Product.findById(productId);
    if (!product) {
      throw notFoundError('Product not found');
    }
    if (product.inventory.quantity < quantity) {
      throw badRequestError('Insufficient stock available');
    }
  }

  const cart = await Cart.findOne({ user: req.user._id });

  if (!cart) {
    throw notFoundError('Cart not found');
  }

  await cart.updateItemQuantity(productId, quantity, variant);

  const cartDetails = await cart.getCartDetails();

  successResponse(res, 'Cart item updated', cartDetails);
});

/**
 * @desc    Remove item from cart
 * @route   DELETE /api/cart/items/:productId
 * @access  Private
 */
export const removeFromCart = asyncHandler(async (req, res) => {
  const { productId } = req.params;
  const { variant } = req.query;

  const cart = await Cart.findOne({ user: req.user._id });

  if (!cart) {
    throw notFoundError('Cart not found');
  }

  await cart.removeItem(productId, variant ? JSON.parse(variant) : null);

  const cartDetails = await cart.getCartDetails();

  successResponse(res, 'Item removed from cart', cartDetails);
});

/**
 * @desc    Clear cart
 * @route   DELETE /api/cart
 * @access  Private
 */
export const clearCart = asyncHandler(async (req, res) => {
  const cart = await Cart.findOne({ user: req.user._id });

  if (!cart) {
    throw notFoundError('Cart not found');
  }

  await cart.clearCart();

  successResponse(res, 'Cart cleared successfully');
});

/**
 * @desc    Apply coupon to cart
 * @route   POST /api/cart/coupon
 * @access  Private
 */
export const applyCoupon = asyncHandler(async (req, res) => {
  const { couponCode } = req.body;

  if (!couponCode) {
    throw badRequestError('Coupon code is required');
  }

  // TODO: Implement coupon validation logic
  // For now, using mock coupon validation
  const validCoupons = {
    'WELCOME10': { discount: 10, type: 'percentage' },
    'SAVE20': { discount: 20, type: 'percentage' },
    'FLAT50': { discount: 50, type: 'fixed' },
  };

  const coupon = validCoupons[couponCode.toUpperCase()];

  if (!coupon) {
    throw badRequestError('Invalid coupon code');
  }

  const cart = await Cart.findOne({ user: req.user._id });

  if (!cart) {
    throw notFoundError('Cart not found');
  }

  // Calculate discount
  const cartDetails = await cart.getCartDetails();
  let discountAmount = 0;

  if (coupon.type === 'percentage') {
    discountAmount = (cartDetails.subtotal * coupon.discount) / 100;
  } else {
    discountAmount = coupon.discount;
  }

  await cart.applyCoupon(couponCode.toUpperCase(), discountAmount);

  const updatedCartDetails = await cart.getCartDetails();

  successResponse(res, 'Coupon applied successfully', updatedCartDetails);
});

/**
 * @desc    Remove coupon from cart
 * @route   DELETE /api/cart/coupon
 * @access  Private
 */
export const removeCoupon = asyncHandler(async (req, res) => {
  const cart = await Cart.findOne({ user: req.user._id });

  if (!cart) {
    throw notFoundError('Cart not found');
  }

  cart.couponCode = null;
  cart.discountAmount = 0;
  await cart.save();

  const cartDetails = await cart.getCartDetails();

  successResponse(res, 'Coupon removed successfully', cartDetails);
});

/**
 * @desc    Sync cart (for logged in users coming from guest cart)
 * @route   POST /api/cart/sync
 * @access  Private
 */
export const syncCart = asyncHandler(async (req, res) => {
  const { items } = req.body;

  if (!Array.isArray(items)) {
    throw badRequestError('Items array is required');
  }

  const cart = await Cart.getOrCreateCart(req.user._id);

  // Add each item to cart
  for (const item of items) {
    const { productId, quantity, variant } = item;

    // Validate product
    const product = await Product.findOne({ _id: productId, isActive: true });
    if (product && product.inventory.quantity >= quantity) {
      await cart.addItem(productId, quantity, variant);
    }
  }

  const cartDetails = await cart.getCartDetails();

  successResponse(res, 'Cart synced successfully', cartDetails);
});

/**
 * @desc    Validate cart (check stock availability)
 * @route   GET /api/cart/validate
 * @access  Private
 */
export const validateCart = asyncHandler(async (req, res) => {
  const cart = await Cart.findOne({ user: req.user._id }).populate('items.product');

  if (!cart) {
    throw notFoundError('Cart not found');
  }

  const validationResults = {
    valid: true,
    items: [],
    errors: [],
  };

  for (const item of cart.items) {
    const product = item.product;
    const itemValidation = {
      productId: product._id,
      name: product.name,
      requestedQuantity: item.quantity,
      availableQuantity: product.inventory.quantity,
      valid: true,
    };

    if (!product.isActive) {
      itemValidation.valid = false;
      itemValidation.error = 'Product is no longer available';
      validationResults.valid = false;
      validationResults.errors.push(itemValidation);
    } else if (product.inventory.quantity < item.quantity) {
      itemValidation.valid = false;
      itemValidation.error = 'Insufficient stock';
      validationResults.valid = false;
      validationResults.errors.push(itemValidation);
    }

    validationResults.items.push(itemValidation);
  }

  successResponse(res, 'Cart validation completed', validationResults);
});
