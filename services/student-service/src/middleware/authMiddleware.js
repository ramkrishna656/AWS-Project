const jwt = require('jsonwebtoken');
const { errorResponse } = require('../utils/apiResponse');

const getJwtSecret = () => {
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is required.');
  return process.env.JWT_SECRET;
};

const authenticate = (req, res, next) => {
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
      decoded = jwt.verify(token, getJwtSecret(), { algorithms: ['HS256'] });
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        return errorResponse(res, 401, 'Authentication token has expired. Please sign in again.');
      }
      return errorResponse(res, 401, 'Invalid authentication token.');
    }

    req.user = {
      id: decoded.id,
      email: decoded.email,
      role: decoded.role,
      name: decoded.name,
      studentProfile: decoded.studentProfile || null,
      facultyProfile: decoded.facultyProfile || null,
    };
    next();
  } catch (error) {
    return errorResponse(res, 500, `Authentication error: ${error.message}`);
  }
};

module.exports = authenticate;
