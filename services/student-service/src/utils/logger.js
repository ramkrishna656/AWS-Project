const logger = {
  info: (msg, ...meta) => {
    if (process.env.NODE_ENV !== 'test') console.log(`[student-service][INFO] ${msg}`, ...meta);
  },
  warn: (msg, ...meta) => {
    if (process.env.NODE_ENV !== 'test') console.warn(`[student-service][WARN] ${msg}`, ...meta);
  },
  error: (msg, ...meta) => {
    if (process.env.NODE_ENV !== 'test') console.error(`[student-service][ERROR] ${msg}`, ...meta);
  },
};

module.exports = logger;
