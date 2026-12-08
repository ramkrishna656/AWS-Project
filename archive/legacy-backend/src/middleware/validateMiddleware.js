const { validationResult } = require('express-validator');
const mongoose = require('mongoose');
const { errorResponse } = require('../utils/apiResponse');

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const formattedErrors = errors.array().map((err) => ({
      field: err.path || err.param,
      message: err.msg,
      value: err.value,
    }));
    return errorResponse(res, 400, 'Validation failed. Please check your input.', formattedErrors);
  }
  next();
};

const validateObjectId = (paramName = 'id') => {
  return (req, res, next) => {
    const id = req.params[paramName];
    if (id && !mongoose.Types.ObjectId.isValid(id)) {
      return errorResponse(res, 400, `Invalid ID format for ${paramName}: ${id}`);
    }
    next();
  };
};

module.exports = {
  validate,
  validateObjectId,
};
