const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const mongoose = require('mongoose');

const announcementRoutes = require('./routes/announcementRoutes');
const internalRoutes = require('./routes/internalRoutes');
const { notFound, errorHandler } = require('./middleware/errorMiddleware');

const app = express();

app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: { policy: 'cross-origin' } }));
const configuredOrigins = (process.env.FRONTEND_URL || '').split(',').map((value) => value.trim().replace(/\/$/, '')).filter(Boolean);
const allowedOrigins = configuredOrigins.length ? configuredOrigins : (process.env.NODE_ENV === 'production' ? [] : ['http://localhost:5173']);
app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin) || (process.env.NODE_ENV !== 'production' && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin))) return callback(null, true);
    return callback(new Error('Origin is not authorized by this service.'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'X-Request-Id'],
}));

if (process.env.NODE_ENV !== 'test') {
  app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
}

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

const healthHandler = (req, res) => {
  const dbState = mongoose.connection.readyState;
  const dbStatus = dbState === 1 ? 'connected' : dbState === 2 ? 'connecting' : 'disconnected';
  const ready = dbState === 1;
  res.status(ready ? 200 : 503).json({
    status: ready ? 'ok' : 'not_ready',
    service: 'announcement-service',
    uptime: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
    database: dbStatus,
    environment: process.env.NODE_ENV || 'development',
  });
};

app.get('/', (req, res) => {
  res.status(200).json({ service: 'Smart Campus Announcement Service', version: '1.0.0', status: 'running' });
});
app.get('/health', healthHandler);
app.get('/readyz', healthHandler);
app.get('/livez', (req, res) => res.status(200).json({ status: 'ok', service: 'announcement-service' }));
app.get('/api/announcements/health', healthHandler);

app.use('/api/announcements', announcementRoutes);
app.use('/internal', internalRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
