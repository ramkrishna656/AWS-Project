const { errorResponse } = require('../utils/apiResponse');

/**
 * Role-based authorization middleware
 * @param  {...string} roles Allowed roles ('admin', 'faculty', 'student')
 */
const authorizeRoles = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return errorResponse(res, 401, 'Unauthorized: User not authenticated.');
    }

    if (!roles.includes(req.user.role)) {
      return errorResponse(
        res,
        403,
        `Access forbidden: You do not have permission to perform this action. Required role: ${roles.join(' or ')}.`
      );
    }

    next();
  };
};

module.exports = authorizeRoles;
