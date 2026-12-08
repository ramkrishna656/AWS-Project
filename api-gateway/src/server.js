const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

const app = require('./app');
const { validateSecurityConfig } = require('./config/security');

const INITIAL_PORT = parseInt(process.env.GATEWAY_PORT || process.env.PORT, 10) || 5000;

const startServer = async () => {
  validateSecurityConfig();
  const listenOnPort = (port) =>
    new Promise((resolve, reject) => {
      const server = app.listen(port, () => {
        console.log(`[api-gateway] Smart Campus API Gateway listening on port ${port}`);
        resolve(server);
      });
      server.on('error', (err) => {
        if ((err.code === 'EACCES' || err.code === 'EADDRINUSE') && port === INITIAL_PORT) {
          console.warn(`[api-gateway] Port ${port} unavailable, retrying on ${port + 1}...`);
          server.close();
          resolve(listenOnPort(port + 1));
          return;
        }
        reject(err);
      });
    });

  const server = await listenOnPort(INITIAL_PORT);

  const shutdown = (signal) => {
    console.log(`[api-gateway] Received ${signal}. Shutting down...`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 10000);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
  return server;
};

if (require.main === module) {
  startServer();
}

module.exports = { startServer };
