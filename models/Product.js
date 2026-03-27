import mongoose from 'mongoose';

/**
 * Product Schema
 * Defines the structure for product documents in the ecommerseai database
 */
const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
      maxlength: [100, 'Product name cannot exceed 100 characters'],
    },
    description: {
      type: String,
      required: [true, 'Product description is required'],
      maxlength: [2000, 'Description cannot exceed 2000 characters'],
    },
    price: {
      type: Number,
      required: [true, 'Product price is required'],
      min: [0, 'Price cannot be negative'],
    },
    comparePrice: {
      type: Number,
      min: [0, 'Compare price cannot be negative'],
      default: 0,
    },
    images: [
      {
        url: { type: String, required: true },
        alt: { type: String, default: '' },
      },
    ],
    category: {
      type: String,
      required: [true, 'Product category is required'],
      trim: true,
    },
    subcategory: {
      type: String,
      trim: true,
    },
    brand: {
      type: String,
      trim: true,
    },
    sku: {
      type: String,
      unique: true,
      sparse: true,
    },
    inventory: {
      quantity: { type: Number, default: 0, min: 0 },
      lowStockThreshold: { type: Number, default: 5 },
    },
    attributes: [
      {
        name: { type: String, required: true },
        value: { type: String, required: true },
      },
    ],
    variants: [
      {
        name: { type: String, required: true },
        options: [{ type: String }],
      },
    ],
    ratings: {
      average: { type: Number, default: 0, min: 0, max: 5 },
      count: { type: Number, default: 0 },
    },
    reviews: [
      {
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        rating: { type: Number, required: true, min: 1, max: 5 },
        comment: { type: String, maxlength: 1000 },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    tags: [{ type: String }],
    isActive: {
      type: Boolean,
      default: true,
    },
    isFeatured: {
      type: Boolean,
      default: false,
    },
    weight: {
      type: Number,
      default: 0,
    },
    dimensions: {
      length: Number,
      width: Number,
      height: Number,
    },
    seo: {
      title: String,
      description: String,
      keywords: [String],
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Indexes for faster queries
productSchema.index({ name: 'text', description: 'text', tags: 'text' });
productSchema.index({ category: 1 });
productSchema.index({ price: 1 });
productSchema.index({ isActive: 1 });
productSchema.index({ isFeatured: 1 });
productSchema.index({ createdAt: -1 });

/**
 * Virtual for discount percentage
 */
productSchema.virtual('discountPercentage').get(function () {
  if (this.comparePrice > this.price && this.comparePrice > 0) {
    return Math.round(((this.comparePrice - this.price) / this.comparePrice) * 100);
  }
  return 0;
});

/**
 * Virtual for stock status
 */
productSchema.virtual('stockStatus').get(function () {
  if (this.inventory.quantity === 0) return 'out_of_stock';
  if (this.inventory.quantity <= this.inventory.lowStockThreshold) return 'low_stock';
  return 'in_stock';
});

/**
 * Pre-save middleware to generate SKU if not provided
 */
productSchema.pre('save', async function (next) {
  if (!this.sku) {
    const timestamp = Date.now().toString(36).toUpperCase();
    const random = Math.random().toString(36).substring(2, 5).toUpperCase();
    this.sku = `SKU-${timestamp}-${random}`;
  }
  next();
});

/**
 * Static method to find featured products
 */
productSchema.statics.findFeatured = function (limit = 10) {
  return this.find({ isActive: true, isFeatured: true }).limit(limit);
};

/**
 * Static method to search products
 */
productSchema.statics.search = function (query, options = {}) {
  const { category, minPrice, maxPrice, sortBy = 'createdAt', order = 'desc' } = options;
  
  const searchCriteria = {
    $or: [
      { name: { $regex: query, $options: 'i' } },
      { description: { $regex: query, $options: 'i' } },
      { tags: { $in: [new RegExp(query, 'i')] } },
    ],
    isActive: true,
  };

  if (category) searchCriteria.category = category;
  if (minPrice !== undefined || maxPrice !== undefined) {
    searchCriteria.price = {};
    if (minPrice !== undefined) searchCriteria.price.$gte = minPrice;
    if (maxPrice !== undefined) searchCriteria.price.$lte = maxPrice;
  }

  const sortOrder = order === 'asc' ? 1 : -1;
  
  return this.find(searchCriteria).sort({ [sortBy]: sortOrder });
};

const Product = mongoose.model('Product', productSchema);

export default Product;
