const logger = {
  info: (msg, ...meta) => {
    if (process.env.NODE_ENV !== 'test') console.log(`[course-service][INFO] ${msg}`, ...meta);
  },
  warn: (msg, ...meta) => {
    if (process.env.NODE_ENV !== 'test') console.warn(`[course-service][WARN] ${msg}`, ...meta);
  },
  error: (msg, ...meta) => {
    if (process.env.NODE_ENV !== 'test') console.error(`[course-service][ERROR] ${msg}`, ...meta);
  },
};

module.exports = logger;
