const logger = {
  info: (msg, ...meta) => {
    if (process.env.NODE_ENV !== 'test') {
      console.log(`[auth-service][INFO] ${msg}`, ...meta);
    }
  },
  warn: (msg, ...meta) => {
    if (process.env.NODE_ENV !== 'test') {
      console.warn(`[auth-service][WARN] ${msg}`, ...meta);
    }
  },
  error: (msg, ...meta) => {
    if (process.env.NODE_ENV !== 'test') {
      console.error(`[auth-service][ERROR] ${msg}`, ...meta);
    }
  },
};

module.exports = logger;
