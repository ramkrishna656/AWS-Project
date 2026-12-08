const jwt = require('jsonwebtoken');

const getJwtSecret = () => {
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is required.');
  return process.env.JWT_SECRET;
};
const getJwtExpiresIn = () => process.env.JWT_EXPIRES_IN || '1d';

const generateToken = (payload) => {
  return jwt.sign(payload, getJwtSecret(), {
    algorithm: 'HS256',
    expiresIn: getJwtExpiresIn(),
  });
};

const verifyToken = (token) => {
  return jwt.verify(token, getJwtSecret(), { algorithms: ['HS256'] });
};

module.exports = {
  generateToken,
  verifyToken,
};
