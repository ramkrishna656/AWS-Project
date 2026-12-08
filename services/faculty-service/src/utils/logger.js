const logger = {
  info: (msg, ...meta) => {
    if (process.env.NODE_ENV !== 'test') console.log(`[faculty-service][INFO] ${msg}`, ...meta);
  },
  warn: (msg, ...meta) => {
    if (process.env.NODE_ENV !== 'test') console.warn(`[faculty-service][WARN] ${msg}`, ...meta);
  },
  error: (msg, ...meta) => {
    if (process.env.NODE_ENV !== 'test') console.error(`[faculty-service][ERROR] ${msg}`, ...meta);
  },
};

module.exports = logger;
