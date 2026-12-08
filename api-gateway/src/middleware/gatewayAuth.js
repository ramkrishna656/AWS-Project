const crypto = require('crypto');
const jwt = require('jsonwebtoken');

const getJwtSecret = () => {
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is required.');
  return process.env.JWT_SECRET;
};

const PUBLIC_PATTERNS = [
  /^\/api\/auth\/login\/?$/,
  /^\/api\/auth\/setup\/?$/,
  /^\/api\/auth\/setup-status\/?$/,
  /^\/api\/auth\/verify\/?$/,
  /^\/api\/(auth|accounts|students|faculty|courses|attendance|announcements|dashboard)\/health\/?$/,
];

const attachRequestId = (req, res, next) => {
  const requestId = req.headers['x-request-id'] || crypto.randomUUID();
  req.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);
  next();
};

const gatewayAuth = (req, res, next) => {
  // Strip spoofable internal headers from external clients
  delete req.headers['x-internal-secret'];
  delete req.headers['x-user-id'];
  delete req.headers['x-user-role'];
  delete req.headers['x-user-email'];
  delete req.headers['x-user-name'];
  delete req.headers['x-gateway-verified'];

  if (req.method === 'OPTIONS') return next();

  const pathOnly = req.originalUrl.split('?')[0];
  if (PUBLIC_PATTERNS.some((re) => re.test(pathOnly))) {
    return next();
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required. No token provided.',
    });
  }

  const token = authHeader.split(' ')[1];
  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required. Invalid token format.',
    });
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret(), { algorithms: ['HS256'] });
    req.user = decoded;
    req.headers['x-user-id'] = String(decoded.id || '');
    req.headers['x-user-role'] = String(decoded.role || '');
    req.headers['x-user-email'] = String(decoded.email || '');
    req.headers['x-user-name'] = String(decoded.name || '');
    req.headers['x-gateway-verified'] = 'true';
    next();
  } catch (err) {
    const message =
      err.name === 'TokenExpiredError'
        ? 'Authentication token has expired. Please sign in again.'
        : 'Invalid authentication token.';
    return res.status(401).json({ success: false, message });
  }
};

module.exports = { attachRequestId, gatewayAuth };
