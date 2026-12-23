/**
 * Centralized Express error-handling middleware.
 * Normalizes Mongoose, MongoDB, JWT, and custom HTTP errors into `{ message, error }`.
 */
const errorHandler = (err, req, res, next) => {
  // If headers were already sent, delegate to Express's default handler
  if (res.headersSent) {
    return next(err);
  }

  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';
  let error = err.code || err.name || 'SERVER_ERROR';

  // Invalid MongoDB ObjectId or type mismatch (e.g. /api/vendors/not-an-id)
  if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid ${err.path}: ${err.value}`;
    error = 'INVALID_ID';
  }

  // Schema validation errors from Mongoose
  if (err.name === 'ValidationError') {
    statusCode = 400;
    const details = Object.values(err.errors).map((e) => e.message);
    message = details.join(', ');
    error = 'VALIDATION_ERROR';
  }

  // MongoDB unique index violation (e.g. registering an existing email)
  if (err.code === 11000) {
    statusCode = 409;
    const fields = Object.keys(err.keyPattern || {});
    const fieldLabel = fields.length ? fields.join(', ') : 'field';
    message = `Duplicate value for ${fieldLabel}`;
    error = 'DUPLICATE_KEY';
  }

  // JWT verification failures
  if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid authentication token';
    error = 'INVALID_TOKEN';
  }

  if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Authentication token has expired';
    error = 'TOKEN_EXPIRED';
  }

  if (statusCode >= 500) {
    console.error(`[ERROR] ${req.method} ${req.originalUrl}:`, err);
  }

  return res.status(statusCode).json({
    message,
    error,
  });
};

/**
 * Helper to create an Error with an attached HTTP status code and error code.
 */
const createHttpError = (statusCode, message, code = 'REQUEST_ERROR') => {
  const err = new Error(message);
  err.statusCode = statusCode;
  err.code = code;
  return err;
};

module.exports = { errorHandler, createHttpError };
