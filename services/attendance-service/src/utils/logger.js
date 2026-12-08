const logger = {
  info: (msg, ...meta) => {
    if (process.env.NODE_ENV !== 'test') console.log(`[attendance-service][INFO] ${msg}`, ...meta);
  },
  warn: (msg, ...meta) => {
    if (process.env.NODE_ENV !== 'test') console.warn(`[attendance-service][WARN] ${msg}`, ...meta);
  },
  error: (msg, ...meta) => {
    if (process.env.NODE_ENV !== 'test') console.error(`[attendance-service][ERROR] ${msg}`, ...meta);
  },
};

module.exports = logger;
