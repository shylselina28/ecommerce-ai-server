/**
 * Custom API Error Class
 * Extends Error to provide additional properties for API error handling
 */
class ApiError extends Error {
  /**
   * Create an API error
   * @param {number} statusCode - HTTP status code
   * @param {string} message - Error message
   * @param {Array} errors - Additional error details
   * @param {string} stack - Error stack trace
   */
  constructor(
    statusCode,
    message = 'Something went wrong',
    errors = [],
    stack = ''
  ) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
    this.success = false;
    this.timestamp = new Date().toISOString();

    if (stack) {
      this.stack = stack;
    } else {
      Error.captureStackTrace(this, this.constructor);
    }
  }

  /**
   * Convert error to JSON format
   * @returns {Object} Error object in JSON format
   */
  toJSON() {
    return {
      success: this.success,
      statusCode: this.statusCode,
      message: this.message,
      errors: this.errors,
      timestamp: this.timestamp,
      ...(process.env.NODE_ENV === 'development' && { stack: this.stack }),
    };
  }
}

/**
 * Create a bad request error (400)
 * @param {string} message - Error message
 * @param {Array} errors - Additional error details
 * @returns {ApiError}
 */
export const badRequestError = (message = 'Bad request', errors = []) => {
  return new ApiError(400, message, errors);
};

/**
 * Create an unauthorized error (401)
 * @param {string} message - Error message
 * @returns {ApiError}
 */
export const unauthorizedError = (message = 'Unauthorized') => {
  return new ApiError(401, message);
};

/**
 * Create a forbidden error (403)
 * @param {string} message - Error message
 * @returns {ApiError}
 */
export const forbiddenError = (message = 'Forbidden') => {
  return new ApiError(403, message);
};

/**
 * Create a not found error (404)
 * @param {string} message - Error message
 * @returns {ApiError}
 */
export const notFoundError = (message = 'Resource not found') => {
  return new ApiError(404, message);
};

/**
 * Create a conflict error (409)
 * @param {string} message - Error message
 * @returns {ApiError}
 */
export const conflictError = (message = 'Resource already exists') => {
  return new ApiError(409, message);
};

/**
 * Create a validation error (422)
 * @param {string} message - Error message
 * @param {Array} errors - Validation error details
 * @returns {ApiError}
 */
export const validationError = (message = 'Validation failed', errors = []) => {
  return new ApiError(422, message, errors);
};

/**
 * Create a server error (500)
 * @param {string} message - Error message
 * @returns {ApiError}
 */
export const serverError = (message = 'Internal server error') => {
  return new ApiError(500, message);
};

export default ApiError;
