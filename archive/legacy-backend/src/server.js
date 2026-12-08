const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

const app = require('./app');
const { connectDB } = require('./config/database');
const { validateSecurityConfig } = require('./config/security');
const logger = require('./utils/logger');

const INITIAL_PORT = parseInt(process.env.PORT, 10) || 5000;

// Start Server Function
const startServer = async () => {
  try {
    validateSecurityConfig();
    // Connect to MongoDB
    await connectDB();

    const listenOnPort = (port) => {
      return new Promise((resolve, reject) => {
        const server = app.listen(port, () => {
          logger.info(`==================================================`);
          logger.info(` Smart Campus Management System - Backend Server  `);
          logger.info(` Port:        http://localhost:${port}             `);
          logger.info(` Environment: ${process.env.NODE_ENV || 'development'} `);
          logger.info(` Health:      http://localhost:${port}/api/health `);
          logger.info(`==================================================`);
          resolve(server);
        });

        server.on('error', (err) => {
          if (err.code === 'EACCES' || err.code === 'EADDRINUSE') {
            logger.warn(
              `[Server] Port ${port} is occupied or reserved by a Windows system service (e.g. HerdHelper / HTTP.sys).`
            );
            if (port === INITIAL_PORT) {
              logger.info(`[Server] Automatically retrying on fallback port http://localhost:${port + 1}...`);
              server.close();
              resolve(listenOnPort(port + 1));
              return;
            }
          }
          reject(err);
        });
      });
    };

    const server = await listenOnPort(INITIAL_PORT);

    // Graceful Shutdown handling
    const shutdown = async (signal) => {
      logger.info(`\n[Server] Received ${signal}. Gracefully shutting down...`);
      server.close(async () => {
        logger.info('[Server] HTTP server closed.');
        try {
          const mongoose = require('mongoose');
          await mongoose.connection.close(false);
          logger.info('[Database] MongoDB connection closed.');
          process.exit(0);
        } catch (err) {
          logger.error('[Database] Error closing connection', err);
          process.exit(1);
        }
      });

      // Force shutdown after 10 seconds timeout
      setTimeout(() => {
        logger.error('[Server] Forced shutdown due to timeout.');
        process.exit(1);
      }, 10000);
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));

    process.on('unhandledRejection', (reason, promise) => {
      logger.error('Unhandled Rejection at:', promise, 'reason:', reason);
    });

    process.on('uncaughtException', (error) => {
      logger.error('Uncaught Exception:', error);
      process.exit(1);
    });

    return server;
  } catch (error) {
    logger.error('Failed to start server:', error.message);
    process.exit(1);
  }
};

// Start when executed directly
if (require.main === module) {
  startServer();
}

module.exports = { startServer };
