const crypto = require('crypto');
const { errorResponse } = require('../utils/apiResponse');

const getExpectedSecret = () => {
  if (!process.env.INTERNAL_SERVICE_SECRET) throw new Error('INTERNAL_SERVICE_SECRET is required.');
  return process.env.INTERNAL_SERVICE_SECRET;
};

const verifyInternalAuth = (req, res, next) => {
  const provided = req.headers['x-internal-secret'];
  const expected = getExpectedSecret();

  if (!provided || typeof provided !== 'string') {
    return errorResponse(res, 401, 'Internal service authentication required.');
  }

  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return errorResponse(res, 403, 'Invalid internal service credentials.');
  }

  next();
};

module.exports = verifyInternalAuth;
