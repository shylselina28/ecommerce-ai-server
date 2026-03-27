/**
 * Standardized API Response Class
 * Ensures consistent response format across all API endpoints
 */
class ApiResponse {
  /**
   * Create a success response
   * @param {number} statusCode - HTTP status code
   * @param {string} message - Response message
   * @param {*} data - Response data
   * @param {boolean} success - Success status
   */
  constructor(statusCode, message, data = null, success = true) {
    this.statusCode = statusCode;
    this.message = message;
    this.data = data;
    this.success = success;
  }

  /**
   * Send JSON response
   * @param {Object} res - Express response object
   */
  send(res) {
    return res.status(this.statusCode).json({
      success: this.success,
      message: this.message,
      data: this.data,
      timestamp: new Date().toISOString(),
    });
  }
}

/**
 * Create a success response (200 OK)
 * @param {Object} res - Express response object
 * @param {string} message - Success message
 * @param {*} data - Response data
 */
export const successResponse = (res, message = 'Success', data = null) => {
  return new ApiResponse(200, message, data).send(res);
};

/**
 * Create a created response (201 Created)
 * @param {Object} res - Express response object
 * @param {string} message - Success message
 * @param {*} data - Response data
 */
export const createdResponse = (res, message = 'Created successfully', data = null) => {
  return new ApiResponse(201, message, data).send(res);
};

/**
 * Create a bad request response (400 Bad Request)
 * @param {Object} res - Express response object
 * @param {string} message - Error message
 */
export const badRequestResponse = (res, message = 'Bad request') => {
  return new ApiResponse(400, message, null, false).send(res);
};

/**
 * Create an unauthorized response (401 Unauthorized)
 * @param {Object} res - Express response object
 * @param {string} message - Error message
 */
export const unauthorizedResponse = (res, message = 'Unauthorized') => {
  return new ApiResponse(401, message, null, false).send(res);
};

/**
 * Create a forbidden response (403 Forbidden)
 * @param {Object} res - Express response object
 * @param {string} message - Error message
 */
export const forbiddenResponse = (res, message = 'Forbidden') => {
  return new ApiResponse(403, message, null, false).send(res);
};

/**
 * Create a not found response (404 Not Found)
 * @param {Object} res - Express response object
 * @param {string} message - Error message
 */
export const notFoundResponse = (res, message = 'Resource not found') => {
  return new ApiResponse(404, message, null, false).send(res);
};

/**
 * Create a server error response (500 Internal Server Error)
 * @param {Object} res - Express response object
 * @param {string} message - Error message
 */
export const serverErrorResponse = (res, message = 'Internal server error') => {
  return new ApiResponse(500, message, null, false).send(res);
};

export default ApiResponse;
