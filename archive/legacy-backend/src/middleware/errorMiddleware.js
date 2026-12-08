const { errorResponse } = require('../utils/apiResponse');
const logger = require('../utils/logger');

const notFound = (req, res, next) => {
  const message = `Route not found: ${req.method} ${req.originalUrl}`;
  return errorResponse(res, 404, message);
};

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  logger.error(`[Error] ${err.message}`, {
    stack: err.stack,
    url: req.originalUrl,
    method: req.method,
  });

  // Handle Mongoose Bad ObjectId (CastError)
  if (err.name === 'CastError') {
    return errorResponse(res, 400, `Resource not found with invalid ID: ${err.value}`);
  }

  // Handle Mongoose duplicate key error (code 11000)
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || err.keyValue || {})[0] || 'field';
    let message = `Duplicate value entered for ${field}. Value must be unique.`;
    
    // Custom friendly message for compound attendance uniqueness
    if (err.keyPattern && err.keyPattern.student && err.keyPattern.course && err.keyPattern.date) {
      message = 'Attendance has already been marked for this student, course, and date.';
    }

    return errorResponse(res, 409, message, { [field]: 'Already exists' });
  }

  // Handle Mongoose validation errors
  if (err.name === 'ValidationError') {
    const formattedErrors = Object.values(err.errors).map((val) => ({
      field: val.path,
      message: val.message,
    }));
    return errorResponse(res, 400, 'Validation error occurred.', formattedErrors);
  }

  // Handle JWT errors
  if (err.name === 'JsonWebTokenError') {
    return errorResponse(res, 401, 'Invalid authentication token.');
  }

  if (err.name === 'TokenExpiredError') {
    return errorResponse(res, 401, 'Authentication token has expired.');
  }

  // Determine HTTP status code
  let statusCode = err.statusCode;
  if (!statusCode || statusCode < 100 || statusCode > 599) {
    statusCode = res.statusCode && res.statusCode !== 200 ? res.statusCode : 500;
  }
  const message = err.message || 'Internal Server Error';

  return errorResponse(
    res,
    statusCode,
    message,
    process.env.NODE_ENV === 'development' ? { stack: err.stack } : null
  );
};

module.exports = {
  notFound,
  errorHandler,
};
