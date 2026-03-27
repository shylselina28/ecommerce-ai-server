import mongoose from 'mongoose';

/**
 * Cart Item Schema (Embedded Document)
 */
const cartItemSchema = new mongoose.Schema({
  product: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true,
  },
  quantity: {
    type: Number,
    required: true,
    min: [1, 'Quantity cannot be less than 1'],
    default: 1,
  },
  variant: {
    name: String,
    value: String,
  },
  addedAt: {
    type: Date,
    default: Date.now,
  },
});

/**
 * Cart Schema
 * Defines the structure for cart documents in the ecommerseai database
 */
const cartSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true, // One cart per user - this creates an index automatically
    },
    items: [cartItemSchema],
    couponCode: {
      type: String,
      default: null,
    },
    discountAmount: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

// User field already indexed above

/**
 * Virtual for cart total items count
 */
cartSchema.virtual('totalItems').get(function () {
  return this.items.reduce((total, item) => total + item.quantity, 0);
});

/**
 * Virtual for cart subtotal (without fetching product details)
 * Note: For accurate pricing, use the instance method getCartDetails
 */
cartSchema.virtual('itemCount').get(function () {
  return this.items.length;
});

/**
 * Instance method to add item to cart
 * @param {string} productId - Product ID
 * @param {number} quantity - Quantity to add
 * @param {Object} variant - Optional variant details
 */
cartSchema.methods.addItem = async function (productId, quantity = 1, variant = null) {
  const existingItemIndex = this.items.findIndex(
    (item) =>
      item.product.toString() === productId &&
      JSON.stringify(item.variant) === JSON.stringify(variant)
  );

  if (existingItemIndex >= 0) {
    // Update existing item quantity
    this.items[existingItemIndex].quantity += quantity;
  } else {
    // Add new item
    this.items.push({
      product: productId,
      quantity,
      variant,
    });
  }

  return await this.save();
};

/**
 * Instance method to update item quantity
 * @param {string} productId - Product ID
 * @param {number} quantity - New quantity
 * @param {Object} variant - Optional variant details
 */
cartSchema.methods.updateItemQuantity = async function (productId, quantity, variant = null) {
  const itemIndex = this.items.findIndex(
    (item) =>
      item.product.toString() === productId &&
      JSON.stringify(item.variant) === JSON.stringify(variant)
  );

  if (itemIndex === -1) {
    throw new Error('Item not found in cart');
  }

  if (quantity <= 0) {
    // Remove item if quantity is 0 or less
    this.items.splice(itemIndex, 1);
  } else {
    this.items[itemIndex].quantity = quantity;
  }

  return await this.save();
};

/**
 * Instance method to remove item from cart
 * @param {string} productId - Product ID
 * @param {Object} variant - Optional variant details
 */
cartSchema.methods.removeItem = async function (productId, variant = null) {
  this.items = this.items.filter(
    (item) =>
      !(
        item.product.toString() === productId &&
        JSON.stringify(item.variant) === JSON.stringify(variant)
      )
  );

  return await this.save();
};

/**
 * Instance method to clear cart
 */
cartSchema.methods.clearCart = async function () {
  this.items = [];
  this.couponCode = null;
  this.discountAmount = 0;
  return await this.save();
};

/**
 * Instance method to apply coupon
 * @param {string} couponCode - Coupon code
 * @param {number} discountAmount - Discount amount
 */
cartSchema.methods.applyCoupon = async function (couponCode, discountAmount) {
  this.couponCode = couponCode;
  this.discountAmount = discountAmount;
  return await this.save();
};

/**
 * Instance method to get detailed cart with product info
 */
cartSchema.methods.getCartDetails = async function () {
  await this.populate('items.product');
  
  const cartDetails = {
    items: [],
    subtotal: 0,
    discountAmount: this.discountAmount,
    total: 0,
    totalItems: this.totalItems,
    itemCount: this.itemCount,
    couponCode: this.couponCode,
  };

  for (const item of this.items) {
    if (item.product && item.product.isActive) {
      const itemTotal = item.product.price * item.quantity;
      cartDetails.items.push({
        product: item.product,
        quantity: item.quantity,
        variant: item.variant,
        price: item.product.price,
        itemTotal,
      });
      cartDetails.subtotal += itemTotal;
    }
  }

  cartDetails.total = cartDetails.subtotal - cartDetails.discountAmount;
  
  return cartDetails;
};

/**
 * Static method to get or create cart for user
 */
cartSchema.statics.getOrCreateCart = async function (userId) {
  let cart = await this.findOne({ user: userId });
  
  if (!cart) {
    cart = await this.create({ user: userId, items: [] });
  }
  
  return cart;
};

const Cart = mongoose.model('Cart', cartSchema);

export default Cart;
