const { verifyToken } = require('../utils/jwt');
const { errorResponse } = require('../utils/apiResponse');
const User = require('../models/User');

const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return errorResponse(res, 401, 'Authentication required. No token provided.');
    }

    const token = authHeader.split(' ')[1];
    if (!token) {
      return errorResponse(res, 401, 'Authentication required. Invalid token format.');
    }

    let decoded;
    try {
      decoded = verifyToken(token);
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        return errorResponse(res, 401, 'Authentication token has expired. Please sign in again.');
      }
      return errorResponse(res, 401, 'Invalid authentication token.');
    }

    const user = await User.findById(decoded.id).select('+role');
    if (!user) {
      return errorResponse(res, 401, 'User account no longer exists.');
    }

    req.user = user;
    next();
  } catch (error) {
    return errorResponse(res, 500, `Authentication error: ${error.message}`);
  }
};

module.exports = authenticate;
