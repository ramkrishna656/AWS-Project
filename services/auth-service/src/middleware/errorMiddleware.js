const { errorResponse } = require('../utils/apiResponse');
const logger = require('../utils/logger');

const notFound = (req, res) => {
  return errorResponse(res, 404, `Route not found: ${req.method} ${req.originalUrl}`);
};

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  logger.error(`${err.message}`, { url: req.originalUrl, method: req.method });

  if (err.name === 'CastError') {
    return errorResponse(res, 400, `Resource not found with invalid ID: ${err.value}`);
  }

  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || err.keyValue || {})[0] || 'field';
    return errorResponse(res, 409, `Duplicate value entered for ${field}. Value must be unique.`, {
      [field]: 'Already exists',
    });
  }

  if (err.name === 'ValidationError') {
    const formattedErrors = Object.values(err.errors).map((val) => ({
      field: val.path,
      message: val.message,
    }));
    return errorResponse(res, 400, 'Validation error occurred.', formattedErrors);
  }

  if (err.name === 'JsonWebTokenError') {
    return errorResponse(res, 401, 'Invalid authentication token.');
  }

  if (err.name === 'TokenExpiredError') {
    return errorResponse(res, 401, 'Authentication token has expired.');
  }

  let statusCode = err.statusCode;
  if (!statusCode || statusCode < 100 || statusCode > 599) {
    statusCode = res.statusCode && res.statusCode !== 200 ? res.statusCode : 500;
  }

  return errorResponse(
    res,
    statusCode,
    err.message || 'Internal Server Error',
    process.env.NODE_ENV === 'development' ? { stack: err.stack } : null
  );
};

module.exports = { notFound, errorHandler };
