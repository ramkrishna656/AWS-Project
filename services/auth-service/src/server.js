const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
require('dotenv').config({ path: path.join(__dirname, '../../../.env') });

const app = require('./app');
const { connectDB, disconnectDB } = require('./config/database');
const { validateSecurityConfig } = require('./config/security');
const { startOutboxWorker, stopOutboxWorker } = require('./services/outboxProcessor');
const logger = require('./utils/logger');

const PORT = parseInt(process.env.AUTH_PORT || process.env.PORT, 10) || 5001;

const startServer = async () => {
  try {
    validateSecurityConfig();
    await connectDB();
    startOutboxWorker();
    const server = app.listen(PORT, () => {
      logger.info(`Auth & Accounts Service running on port ${PORT}`);
    });

    const shutdown = async (signal) => {
      logger.info(`Received ${signal}. Gracefully shutting down...`);
      stopOutboxWorker();
      server.close(async () => {
        await disconnectDB();
        process.exit(0);
      });
      setTimeout(() => process.exit(1), 10000);
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));

    return server;
  } catch (error) {
    logger.error('Failed to start auth-service:', error.message);
    process.exit(1);
  }
};

if (require.main === module) {
  startServer();
}

module.exports = { startServer };
