const { errorResponse } = require('../utils/apiResponse');
const logger = require('../utils/logger');

const notFound = (req, res) => errorResponse(res, 404, `Route not found: ${req.method} ${req.originalUrl}`);

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  logger.error(`${err.message}`, { url: req.originalUrl, method: req.method });

  if (err.name === 'CastError') {
    return errorResponse(res, 400, `Resource not found with invalid ID: ${err.value}`);
  }
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || err.keyValue || {})[0] || 'field';
    let message = `Duplicate value entered for ${field}. Value must be unique.`;
    if (err.keyPattern && err.keyPattern.student && err.keyPattern.course && err.keyPattern.date) {
      message = 'Attendance has already been marked for this student, course, and date.';
    }
    return errorResponse(res, 409, message, { [field]: 'Already exists' });
  }
  if (err.name === 'ValidationError') {
    const formattedErrors = Object.values(err.errors).map((val) => ({
      field: val.path,
      message: val.message,
    }));
    return errorResponse(res, 400, 'Validation error occurred.', formattedErrors);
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
