const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');

const { getServiceTargets, getServiceRegistry } = require('./config/services');
const { attachRequestId, gatewayAuth } = require('./middleware/gatewayAuth');
const { createServiceProxy } = require('./middleware/proxyMiddleware');

const app = express();

app.use(attachRequestId);

app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
    crossOriginOpenerPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

const defaultOrigins = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:5174',
  'http://127.0.0.1:5174',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
];
const configuredOrigins = process.env.FRONTEND_URL
  ? process.env.FRONTEND_URL.split(',').map((url) => url.trim().replace(/\/$/, ''))
  : [];
const allowedOrigins = Array.from(new Set([...(process.env.NODE_ENV !== 'production' ? defaultOrigins : []), ...configuredOrigins]));

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      const isAllowed =
        allowedOrigins.includes(origin) ||
        (process.env.NODE_ENV !== 'production' &&
          (origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:')));
      if (isAllowed) return callback(null, true);
      return callback(new Error(`Not allowed by CORS: Origin ${origin} is not authorized`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'X-Request-Id'],
    exposedHeaders: ['Content-Range', 'X-Total-Count', 'X-Request-Id', 'X-Upstream-Service'],
    maxAge: 86400,
  })
);

if (process.env.NODE_ENV !== 'test') {
  morgan.token('req-id', (req) => req.requestId || '-');
  app.use(morgan(':method :url :status :res[content-length] - :response-time ms [reqId=:req-id]'));
}

const isTestEnv = process.env.NODE_ENV === 'test';
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 500,
  message: {
    success: false,
    message: 'Too many requests from this IP, please try again after 15 minutes.',
  },
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => isTestEnv,
});
app.use('/api/', globalLimiter);

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: {
    success: false,
    message: 'Too many authentication attempts. Please try again after 15 minutes.',
  },
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => isTestEnv,
});
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/setup', authLimiter);

// Preserve raw body for faithful proxy forwarding
app.use(express.raw({ type: '*/*', limit: '10mb' }));

// Gateway Root & Health Endpoints
app.get('/', (req, res) => {
  res.status(200).json({
    name: 'Smart Campus Management API Gateway',
    version: '1.0.0',
    status: 'running',
    health: '/api/health',
    servicesHealth: '/api/health/services',
  });
});

app.get(['/health', '/api/health'], (req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'api-gateway',
    uptime: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development',
  });
});
app.get('/livez', (req, res) => res.status(200).json({ status: 'ok', service: 'api-gateway' }));

const checkServicesReadiness = async () => {
  const registry = getServiceRegistry();
  const checks = await Promise.allSettled(
    registry.map(async (svc) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2500);
      try {
        const r = await fetch(`${svc.url.replace(/\/$/, '')}/readyz`, { signal: controller.signal });
        clearTimeout(timer);
        await r.text();
        return { name: svc.name, status: r.ok ? 'ok' : 'degraded', httpStatus: r.status };
      } catch (err) {
        clearTimeout(timer);
        return { name: svc.name, status: 'unavailable', error: err.message };
      }
    })
  );

  const services = checks.map((c) => (c.status === 'fulfilled' ? c.value : { status: 'unavailable' }));
  const allOk = services.every((s) => s.status === 'ok');
  return { allOk, services };
};

app.get('/readyz', async (req, res) => {
  const { allOk, services } = await checkServicesReadiness();
  const configured = Boolean(process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length >= 32);
  const ready = allOk && configured;
  res.status(ready ? 200 : 503).json({
    status: ready ? 'ok' : 'not_ready',
    service: 'api-gateway',
    services,
  });
});

app.get('/api/health/services', async (req, res) => {
  const { allOk, services } = await checkServicesReadiness();
  res.status(allOk ? 200 : 207).json({
    status: allOk ? 'ok' : 'degraded',
    service: 'api-gateway',
    timestamp: new Date().toISOString(),
    services,
  });
});

// Block external access to internal service-only endpoints
app.use('/internal', (req, res) => {
  res.status(403).json({
    success: false,
    message: 'Forbidden: Internal endpoints are not exposed through the API Gateway.',
  });
});

// Gateway JWT Validation & User Context Injection for /api/*
app.use('/api', gatewayAuth);

// Route Dispatching to Microservices
app.use('/api/auth', createServiceProxy('auth-service', () => getServiceTargets().auth));
app.use('/api/accounts', createServiceProxy('auth-service', () => getServiceTargets().accounts));
app.use('/api/users', createServiceProxy('auth-service', () => getServiceTargets().users));
app.use('/api/students', createServiceProxy('student-service', () => getServiceTargets().students));
app.use('/api/faculty', createServiceProxy('faculty-service', () => getServiceTargets().faculty));
app.use('/api/courses', createServiceProxy('course-service', () => getServiceTargets().courses));
app.use('/api/attendance', createServiceProxy('attendance-service', () => getServiceTargets().attendance));
app.use('/api/announcements', createServiceProxy('announcement-service', () => getServiceTargets().announcements));
app.use('/api/dashboard', createServiceProxy('dashboard-service', () => getServiceTargets().dashboard));

// 404 Handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found on API Gateway: ${req.method} ${req.originalUrl}`,
  });
});

// Centralized Error Middleware
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  const statusCode = err.statusCode || (err.message?.includes('CORS') ? 403 : 500);
  res.status(statusCode).json({
    success: false,
    message: err.message || 'API Gateway Error',
  });
});

module.exports = app;
