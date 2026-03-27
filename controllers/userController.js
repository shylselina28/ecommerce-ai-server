import { User } from '../models/index.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { successResponse, createdResponse, notFoundResponse } from '../utils/ApiResponse.js';
import ApiError, {
  badRequestError,
  notFoundError,
  conflictError,
} from '../utils/ApiError.js';

/**
 * @desc    Get all users
 * @route   GET /api/users
 * @access  Private/Admin
 */
export const getAllUsers = asyncHandler(async (req, res) => {
  const { page = 1, limit = 10, role, search } = req.query;

  // Build query
  const query = {};
  
  if (role) {
    query.role = role;
  }
  
  if (search) {
    query.$or = [
      { name: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
    ];
  }

  // Pagination
  const pageNum = parseInt(page, 10);
  const limitNum = parseInt(limit, 10);
  const skip = (pageNum - 1) * limitNum;

  // Execute query
  const users = await User.find(query)
    .select('-password')
    .skip(skip)
    .limit(limitNum)
    .sort({ createdAt: -1 });

  // Get total count
  const total = await User.countDocuments(query);

  successResponse(res, 'Users retrieved successfully', {
    users,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      pages: Math.ceil(total / limitNum),
    },
  });
});

/**
 * @desc    Get single user
 * @route   GET /api/users/:id
 * @access  Private/Admin
 */
export const getUserById = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id).select('-password');

  if (!user) {
    throw notFoundError('User not found');
  }

  successResponse(res, 'User retrieved successfully', { user });
});

/**
 * @desc    Create new user (Admin only)
 * @route   POST /api/users
 * @access  Private/Admin
 */
export const createUser = asyncHandler(async (req, res) => {
  const { name, email, password, phone, role } = req.body;

  // Check if user exists
  const existingUser = await User.findOne({ email });
  if (existingUser) {
    throw conflictError('User with this email already exists');
  }

  // Create user
  const user = await User.create({
    name,
    email,
    password,
    phone,
    role: role || 'user',
  });

  createdResponse(res, 'User created successfully', {
    user: user.getPublicProfile(),
  });
});

/**
 * @desc    Update user (Admin only)
 * @route   PUT /api/users/:id
 * @access  Private/Admin
 */
export const updateUser = asyncHandler(async (req, res) => {
  const { name, email, phone, role, isActive } = req.body;

  const user = await User.findById(req.params.id);

  if (!user) {
    throw notFoundError('User not found');
  }

  // Check email uniqueness if being updated
  if (email && email !== user.email) {
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      throw conflictError('Email already in use');
    }
    user.email = email;
  }

  // Update fields
  if (name) user.name = name;
  if (phone) user.phone = phone;
  if (role) user.role = role;
  if (isActive !== undefined) user.isActive = isActive;

  await user.save();

  successResponse(res, 'User updated successfully', {
    user: user.getPublicProfile(),
  });
});

/**
 * @desc    Delete user (Admin only)
 * @route   DELETE /api/users/:id
 * @access  Private/Admin
 */
export const deleteUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);

  if (!user) {
    throw notFoundError('User not found');
  }

  // Prevent admin from deleting themselves
  if (user._id.toString() === req.user._id.toString()) {
    throw badRequestError('You cannot delete your own account');
  }

  await User.findByIdAndDelete(req.params.id);

  successResponse(res, 'User deleted successfully');
});

/**
 * @desc    Add address to user
 * @route   POST /api/users/address
 * @access  Private
 */
export const addAddress = asyncHandler(async (req, res) => {
  const { street, city, state, zipCode, country, isDefault } = req.body;

  const user = await User.findById(req.user._id);

  if (!user) {
    throw notFoundError('User not found');
  }

  // If this is the default address, unset other defaults
  if (isDefault) {
    user.addresses.forEach((addr) => {
      addr.isDefault = false;
    });
  }

  // Add new address
  user.addresses.push({
    street,
    city,
    state,
    zipCode,
    country: country || 'India',
    isDefault: isDefault || false,
  });

  await user.save();

  successResponse(res, 'Address added successfully', {
    addresses: user.addresses,
  });
});

/**
 * @desc    Update user address
 * @route   PUT /api/users/address/:addressId
 * @access  Private
 */
export const updateAddress = asyncHandler(async (req, res) => {
  const { street, city, state, zipCode, country, isDefault } = req.body;
  const { addressId } = req.params;

  const user = await User.findById(req.user._id);

  if (!user) {
    throw notFoundError('User not found');
  }

  const address = user.addresses.id(addressId);

  if (!address) {
    throw notFoundError('Address not found');
  }

  // If setting as default, unset others
  if (isDefault) {
    user.addresses.forEach((addr) => {
      addr.isDefault = false;
    });
  }

  // Update fields
  if (street) address.street = street;
  if (city) address.city = city;
  if (state) address.state = state;
  if (zipCode) address.zipCode = zipCode;
  if (country) address.country = country;
  if (isDefault !== undefined) address.isDefault = isDefault;

  await user.save();

  successResponse(res, 'Address updated successfully', {
    addresses: user.addresses,
  });
});

/**
 * @desc    Delete user address
 * @route   DELETE /api/users/address/:addressId
 * @access  Private
 */
export const deleteAddress = asyncHandler(async (req, res) => {
  const { addressId } = req.params;

  const user = await User.findById(req.user._id);

  if (!user) {
    throw notFoundError('User not found');
  }

  const address = user.addresses.id(addressId);

  if (!address) {
    throw notFoundError('Address not found');
  }

  user.addresses.pull(addressId);
  await user.save();

  successResponse(res, 'Address deleted successfully', {
    addresses: user.addresses,
  });
});

/**
 * @desc    Get user addresses
 * @route   GET /api/users/addresses
 * @access  Private
 */
export const getAddresses = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('addresses');

  if (!user) {
    throw notFoundError('User not found');
  }

  successResponse(res, 'Addresses retrieved successfully', {
    addresses: user.addresses,
  });
});

/**
 * @desc    Add/Remove product from wishlist
 * @route   POST /api/users/wishlist/:productId
 * @access  Private
 */
export const toggleWishlist = asyncHandler(async (req, res) => {
  const { productId } = req.params;

  const user = await User.findById(req.user._id);

  if (!user) {
    throw notFoundError('User not found');
  }

  const wishlistIndex = user.wishlist.indexOf(productId);

  if (wishlistIndex === -1) {
    // Add to wishlist
    user.wishlist.push(productId);
    await user.save();
    successResponse(res, 'Product added to wishlist', {
      wishlist: user.wishlist,
    });
  } else {
    // Remove from wishlist
    user.wishlist.splice(wishlistIndex, 1);
    await user.save();
    successResponse(res, 'Product removed from wishlist', {
      wishlist: user.wishlist,
    });
  }
});

/**
 * @desc    Get user wishlist
 * @route   GET /api/users/wishlist
 * @access  Private
 */
export const getWishlist = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id)
    .populate('wishlist', 'name price images category ratings');

  if (!user) {
    throw notFoundError('User not found');
  }

  successResponse(res, 'Wishlist retrieved successfully', {
    wishlist: user.wishlist,
  });
});
