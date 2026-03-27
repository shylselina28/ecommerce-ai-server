import jwt from 'jsonwebtoken';
import { User } from '../models/index.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { createdResponse, successResponse } from '../utils/ApiResponse.js';
import ApiError, {
  badRequestError,
  unauthorizedError,
  conflictError,
  notFoundError,
} from '../utils/ApiError.js';
import {
  generateToken,
  setTokenCookie,
  clearTokenCookie,
} from '../middleware/auth.js';

/**
 * @desc    Register a new user
 * @route   POST /api/auth/register
 * @access  Public
 */
export const register = asyncHandler(async (req, res) => {
  const { name, email, password, phone } = req.body;

  // Check if user already exists
  const existingUser = await User.findOne({ email });
  if (existingUser) {
    throw conflictError('User with this email already exists');
  }

  // Create new user
  const user = await User.create({
    name,
    email,
    password,
    phone,
  });

  // Generate token
  const token = generateToken(user._id);

  // Set token cookie
  setTokenCookie(res, token);

  // Return user data (excluding password)
  createdResponse(res, 'User registered successfully', {
    user: user.getPublicProfile(),
    token,
  });
});

/**
 * @desc    Login user
 * @route   POST /api/auth/login
 * @access  Public
 */
export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  // Find user with password
  const user = await User.findOne({ email }).select('+password');

  if (!user) {
    throw unauthorizedError('Invalid email or password');
  }

  // Check if user is active
  if (!user.isActive) {
    throw unauthorizedError('Your account has been deactivated. Please contact support.');
  }

  // Check password
  const isPasswordMatch = await user.comparePassword(password);

  if (!isPasswordMatch) {
    throw unauthorizedError('Invalid email or password');
  }

  // Update last login
  user.lastLogin = new Date();
  await user.save({ validateBeforeSave: false });

  // Generate token
  const token = generateToken(user._id);

  // Set token cookie
  setTokenCookie(res, token);

  // Return user data
  successResponse(res, 'Login successful', {
    user: user.getPublicProfile(),
    token,
  });
});

/**
 * @desc    Logout user
 * @route   POST /api/auth/logout
 * @access  Private
 */
export const logout = asyncHandler(async (req, res) => {
  // Clear token cookie
  clearTokenCookie(res);

  successResponse(res, 'Logged out successfully');
});

/**
 * @desc    Get current logged in user
 * @route   GET /api/auth/me
 * @access  Private
 */
export const getMe = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);

  if (!user) {
    throw notFoundError('User not found');
  }

  successResponse(res, 'User profile retrieved successfully', {
    user: user.getPublicProfile(),
  });
});

/**
 * @desc    Update user profile
 * @route   PUT /api/auth/update-profile
 * @access  Private
 */
export const updateProfile = asyncHandler(async (req, res) => {
  const { name, phone, avatar } = req.body;

  const updateData = {};
  if (name) updateData.name = name;
  if (phone) updateData.phone = phone;
  if (avatar) updateData.avatar = avatar;

  const user = await User.findByIdAndUpdate(
    req.user._id,
    updateData,
    {
      new: true,
      runValidators: true,
    }
  );

  if (!user) {
    throw notFoundError('User not found');
  }

  successResponse(res, 'Profile updated successfully', {
    user: user.getPublicProfile(),
  });
});

/**
 * @desc    Change password
 * @route   PUT /api/auth/change-password
 * @access  Private
 */
export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  // Get user with password
  const user = await User.findById(req.user._id).select('+password');

  if (!user) {
    throw notFoundError('User not found');
  }

  // Check current password
  const isMatch = await user.comparePassword(currentPassword);

  if (!isMatch) {
    throw badRequestError('Current password is incorrect');
  }

  // Update password
  user.password = newPassword;
  await user.save();

  successResponse(res, 'Password changed successfully');
});

/**
 * @desc    Forgot password
 * @route   POST /api/auth/forgot-password
 * @access  Public
 */
export const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;

  const user = await User.findOne({ email });

  if (!user) {
    // Don't reveal if user exists
    return successResponse(res, 'If a user with this email exists, a password reset link has been sent');
  }

  // Generate reset token (simplified - in production, use crypto)
  const resetToken = generateToken(user._id);
  
  // Save reset token and expiry to user
  user.resetPasswordToken = resetToken;
  user.resetPasswordExpire = Date.now() + 30 * 60 * 1000; // 30 minutes
  await user.save({ validateBeforeSave: false });

  // TODO: Send email with reset link
  // In production, send an email with the reset link
  // For now, return the token in response (development only)

  successResponse(res, 'Password reset link sent', {
    resetToken, // Remove in production
    resetUrl: `${process.env.FRONTEND_URL}/reset-password?token=${resetToken}`,
  });
});

/**
 * @desc    Reset password
 * @route   POST /api/auth/reset-password
 * @access  Public
 */
export const resetPassword = asyncHandler(async (req, res) => {
  const { token, newPassword } = req.body;

  // Find user with valid reset token
  const user = await User.findOne({
    resetPasswordToken: token,
    resetPasswordExpire: { $gt: Date.now() },
  });

  if (!user) {
    throw badRequestError('Invalid or expired reset token');
  }

  // Update password
  user.password = newPassword;
  user.resetPasswordToken = undefined;
  user.resetPasswordExpire = undefined;
  await user.save();

  successResponse(res, 'Password reset successful. Please login with your new password.');
});

/**
 * @desc    Refresh token
 * @route   POST /api/auth/refresh-token
 * @access  Public
 */
export const refreshToken = asyncHandler(async (req, res) => {
  const { token } = req.body;

  if (!token) {
    throw badRequestError('Refresh token is required');
  }

  try {
    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // Find user
    const user = await User.findById(decoded.id);
    
    if (!user || !user.isActive) {
      throw unauthorizedError('Invalid token');
    }

    // Generate new token
    const newToken = generateToken(user._id);

    // Set new cookie
    setTokenCookie(res, newToken);

    successResponse(res, 'Token refreshed successfully', {
      token: newToken,
    });
  } catch (error) {
    throw unauthorizedError('Invalid or expired token');
  }
});
