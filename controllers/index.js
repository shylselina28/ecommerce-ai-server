/**
 * Controllers Index File
 * Centralizes all controller exports for easy importing
 */

import * as authController from './authController.js';
import * as userController from './userController.js';
import * as productController from './productController.js';
import * as cartController from './cartController.js';
import * as orderController from './orderController.js';

export {
  authController,
  userController,
  productController,
  cartController,
  orderController,
};

export default {
  authController,
  userController,
  productController,
  cartController,
  orderController,
};
