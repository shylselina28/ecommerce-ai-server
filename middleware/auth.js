import jwt from 'jsonwebtoken';
import { User } from '../models/index.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import ApiError, { unauthorizedError, forbiddenError } from '../utils/ApiError.js';

/**
 * Authentication Middleware
 * Verifies JWT token and attaches user to request object
 */
export const authenticate = asyncHandler(async (req, res, next) => {
  let token;

  // Check for token in Authorization header
  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    token = req.headers.authorization.split(' ')[1];
  }
  // Check for token in cookies
  else if (req.cookies && req.cookies.token) {
    token = req.cookies.token;
  }

  // Check if token exists
  if (!token) {
    throw unauthorizedError('Access denied. No token provided.');
  }

  try {
    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Find user by ID
    const user = await User.findById(decoded.id);

    if (!user) {
      throw unauthorizedError('User not found. Token is invalid.');
    }

    // Check if user is active
    if (!user.isActive) {
      throw forbiddenError('Your account has been deactivated. Please contact support.');
    }

    // Attach user to request object
    req.user = user;
    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      throw unauthorizedError('Invalid token.');
    }
    if (error.name === 'TokenExpiredError') {
      throw unauthorizedError('Token has expired. Please login again.');
    }
    throw error;
  }
});

/**
 * Optional Authentication Middleware
 * Attaches user to request if token exists, but doesn't require it
 */
export const optionalAuth = asyncHandler(async (req, res, next) => {
  let token;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    token = req.headers.authorization.split(' ')[1];
  } else if (req.cookies && req.cookies.token) {
    token = req.cookies.token;
  }

  if (token) {
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id);
      if (user && user.isActive) {
        req.user = user;
      }
    } catch (error) {
      // Silently fail for optional auth
      req.user = null;
    }
  }

  next();
});

/**
 * Authorization Middleware - Check User Roles
 * @param  {...string} roles - Allowed roles
 * @returns {Function} Middleware function
 */
export const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      throw unauthorizedError('Access denied. Please login.');
    }

    if (!roles.includes(req.user.role)) {
      throw forbiddenError(
        `Access denied. Role '${req.user.role}' is not authorized to access this resource.`
      );
    }

    next();
  };
};

/**
 * Admin Only Middleware
 * Shortcut for authorize('admin')
 */
export const adminOnly = authorize('admin');

/**
 * Seller or Admin Middleware
 * Shortcut for authorize('seller', 'admin')
 */
export const sellerOrAdmin = authorize('seller', 'admin');

/**
 * Generate JWT Token
 * @param {string} id - User ID
 * @returns {string} JWT token
 */
export const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE || '7d',
  });
};

/**
 * Generate Refresh Token
 * @param {string} id - User ID
 * @returns {string} Refresh JWT token
 */
export const generateRefreshToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_REFRESH_EXPIRE || '30d',
  });
};

/**
 * Set token cookie
 * @param {Object} res - Express response object
 * @param {string} token - JWT token
 */
export const setTokenCookie = (res, token) => {
  const cookieExpire = parseInt(process.env.JWT_COOKIE_EXPIRE) || 7;

  const options = {
    expires: new Date(Date.now() + cookieExpire * 24 * 60 * 60 * 1000),
    httpOnly: true, // Prevent XSS attacks
    secure: process.env.NODE_ENV === 'production', // HTTPS only in production
    sameSite: 'strict', // CSRF protection
  };

  res.cookie('token', token, options);
};

/**
 * Clear token cookie
 * @param {Object} res - Express response object
 */
export const clearTokenCookie = (res) => {
  res.cookie('token', 'none', {
    expires: new Date(Date.now() + 10 * 1000),
    httpOnly: true,
  });
};

/**
 * Verify token utility function
 * @param {string} token - JWT token to verify
 * @returns {Object} Decoded token payload
 */
export const verifyToken = (token) => {
  return jwt.verify(token, process.env.JWT_SECRET);
};

export default {
  authenticate,
  optionalAuth,
  authorize,
  adminOnly,
  sellerOrAdmin,
  generateToken,
  generateRefreshToken,
  setTokenCookie,
  clearTokenCookie,
  verifyToken,
};
