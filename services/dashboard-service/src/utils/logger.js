const logger = {
  info: (msg, ...meta) => {
    if (process.env.NODE_ENV !== 'test') console.log(`[dashboard-service][INFO] ${msg}`, ...meta);
  },
  warn: (msg, ...meta) => {
    if (process.env.NODE_ENV !== 'test') console.warn(`[dashboard-service][WARN] ${msg}`, ...meta);
  },
  error: (msg, ...meta) => {
    if (process.env.NODE_ENV !== 'test') console.error(`[dashboard-service][ERROR] ${msg}`, ...meta);
  },
};

module.exports = logger;
