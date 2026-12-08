const REQUIRED_SECRET_LENGTH = 32;
const REQUIRED_SERVICE_ENVS = [
  'AUTH_SERVICE_URL',
  'STUDENT_SERVICE_URL',
  'FACULTY_SERVICE_URL',
  'COURSE_SERVICE_URL',
  'ATTENDANCE_SERVICE_URL',
  'ANNOUNCEMENT_SERVICE_URL',
  'DASHBOARD_SERVICE_URL',
];

function resolveServiceUrl(envName, devFallback) {
  const value = typeof process.env[envName] === 'string' ? process.env[envName].trim() : '';
  if (value) {
    if (!/^https?:\/\//i.test(value)) {
      throw new Error(`${envName} must be a valid HTTP/HTTPS URL.`);
    }
    return value;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error(`${envName} must be explicitly configured when NODE_ENV=production.`);
  }
  return devFallback;
}

function validateSecurityConfig() {
  const secret = process.env.JWT_SECRET;
  const value = typeof secret === 'string' ? secret.trim() : '';
  const placeholder = /^(replace|change|example|your[_-]?|<)/i.test(value);
  if (value.length < REQUIRED_SECRET_LENGTH || placeholder || new Set(value).size < 16) {
    throw new Error(`JWT_SECRET must be a generated secret with at least ${REQUIRED_SECRET_LENGTH} characters and sufficient variation.`);
  }
  if (process.env.NODE_ENV === 'production') {
    for (const envName of REQUIRED_SERVICE_ENVS) {
      resolveServiceUrl(envName, '');
    }
  }
}

module.exports = { validateSecurityConfig, resolveServiceUrl };
