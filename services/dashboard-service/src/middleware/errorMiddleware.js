const { errorResponse } = require('../utils/apiResponse');
const logger = require('../utils/logger');

const notFound = (req, res) => errorResponse(res, 404, `Route not found: ${req.method} ${req.originalUrl}`);

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  logger.error(`${err.message}`, { url: req.originalUrl, method: req.method });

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
