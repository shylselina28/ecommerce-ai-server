import mongoose from 'mongoose';

/**
 * Order Item Schema (Embedded Document)
 */
const orderItemSchema = new mongoose.Schema({
  product: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true,
  },
  name: {
    type: String,
    required: true,
  },
  image: {
    type: String,
    required: true,
  },
  price: {
    type: Number,
    required: true,
  },
  quantity: {
    type: Number,
    required: true,
    min: [1, 'Quantity cannot be less than 1'],
  },
  variant: {
    name: String,
    value: String,
  },
});

/**
 * Shipping Address Schema (Embedded Document)
 */
const shippingAddressSchema = new mongoose.Schema({
  street: { type: String, required: true },
  city: { type: String, required: true },
  state: { type: String, required: true },
  zipCode: { type: String, required: true },
  country: { type: String, required: true, default: 'India' },
  phone: { type: String, required: true },
});

/**
 * Payment Info Schema (Embedded Document)
 */
const paymentInfoSchema = new mongoose.Schema({
  method: {
    type: String,
    required: true,
    enum: ['card', 'upi', 'cod', 'wallet', 'netbanking'],
  },
  status: {
    type: String,
    enum: ['pending', 'completed', 'failed', 'refunded'],
    default: 'pending',
  },
  transactionId: {
    type: String,
  },
  paidAt: {
    type: Date,
  },
});

/**
 * Order Schema
 * Defines the structure for order documents in the ecommerseai database
 */
const orderSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    orderItems: [orderItemSchema],
    shippingAddress: shippingAddressSchema,
    paymentInfo: paymentInfoSchema,
    itemsPrice: {
      type: Number,
      required: true,
      default: 0,
    },
    taxPrice: {
      type: Number,
      required: true,
      default: 0,
    },
    shippingPrice: {
      type: Number,
      required: true,
      default: 0,
    },
    discountAmount: {
      type: Number,
      default: 0,
    },
    totalPrice: {
      type: Number,
      required: true,
      default: 0,
    },
    orderStatus: {
      type: String,
      enum: ['pending', 'processing', 'shipped', 'delivered', 'cancelled', 'returned'],
      default: 'pending',
    },
    statusHistory: [
      {
        status: { type: String, required: true },
        timestamp: { type: Date, default: Date.now },
        note: String,
      },
    ],
    deliveredAt: {
      type: Date,
    },
    trackingNumber: {
      type: String,
    },
    trackingUrl: {
      type: String,
    },
    notes: {
      type: String,
      maxlength: 500,
    },
    couponCode: {
      type: String,
    },
    isPaid: {
      type: Boolean,
      default: false,
    },
    paidAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes for faster queries
orderSchema.index({ user: 1 });
orderSchema.index({ orderStatus: 1 });
orderSchema.index({ createdAt: -1 });
orderSchema.index({ 'paymentInfo.status': 1 });

/**
 * Pre-save middleware to calculate totals
 */
orderSchema.pre('save', async function (next) {
  if (this.isModified('orderItems')) {
    // Calculate items price
    this.itemsPrice = this.orderItems.reduce(
      (acc, item) => acc + item.price * item.quantity,
      0
    );
    
    // Calculate total price
    this.totalPrice = 
      this.itemsPrice + 
      this.taxPrice + 
      this.shippingPrice - 
      this.discountAmount;
  }
  next();
});

/**
 * Instance method to update order status
 */
orderSchema.methods.updateStatus = async function (newStatus, note = '') {
  this.orderStatus = newStatus;
  this.statusHistory.push({
    status: newStatus,
    note,
  });
  
  if (newStatus === 'delivered') {
    this.deliveredAt = new Date();
  }
  
  return await this.save();
};

/**
 * Static method to get user's orders
 */
orderSchema.statics.getUserOrders = function (userId, options = {}) {
  const { status, limit = 10, page = 1 } = options;
  const query = { user: userId };
  
  if (status) {
    query.orderStatus = status;
  }
  
  return this.find(query)
    .sort({ createdAt: -1 })
    .limit(limit * 1)
    .skip((page - 1) * limit)
    .populate('orderItems.product', 'name images');
};

/**
 * Static method to get sales statistics
 */
orderSchema.statics.getSalesStats = async function (startDate, endDate) {
  return await this.aggregate([
    {
      $match: {
        createdAt: { $gte: startDate, $lte: endDate },
        orderStatus: { $nin: ['cancelled', 'returned'] },
      },
    },
    {
      $group: {
        _id: null,
        totalSales: { $sum: '$totalPrice' },
        totalOrders: { $sum: 1 },
        averageOrderValue: { $avg: '$totalPrice' },
      },
    },
  ]);
};

const Order = mongoose.model('Order', orderSchema);

export default Order;
