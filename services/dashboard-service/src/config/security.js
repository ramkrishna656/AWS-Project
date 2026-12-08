const REQUIRED_SECRET_LENGTH = 32;
const REQUIRED_SERVICE_ENVS = [
  'STUDENT_SERVICE_URL',
  'FACULTY_SERVICE_URL',
  'COURSE_SERVICE_URL',
  'ATTENDANCE_SERVICE_URL',
  'ANNOUNCEMENT_SERVICE_URL',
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
  for (const name of ['JWT_SECRET', 'INTERNAL_SERVICE_SECRET']) {
    const value = typeof process.env[name] === 'string' ? process.env[name].trim() : '';
    const placeholder = /^(replace|change|example|your[_-]?|<)/i.test(value);
    if (value.length < REQUIRED_SECRET_LENGTH || placeholder || new Set(value).size < 16) {
      throw new Error(`${name} must be a generated secret with at least ${REQUIRED_SECRET_LENGTH} characters and sufficient variation.`);
    }
  }
  if (process.env.JWT_SECRET.trim() === process.env.INTERNAL_SERVICE_SECRET.trim()) {
    throw new Error('JWT_SECRET and INTERNAL_SERVICE_SECRET must be different values.');
  }
  const uri = process.env.DASHBOARD_MONGODB_URI || process.env.MONGODB_URI || process.env.MONGO_URI;
  if (!uri || !/^mongodb(?:\+srv)?:\/\//i.test(uri.trim())) {
    throw new Error('DASHBOARD_MONGODB_URI or MONGODB_URI must be a valid MongoDB URI.');
  }
  if (process.env.NODE_ENV === 'production') {
    for (const envName of REQUIRED_SERVICE_ENVS) {
      resolveServiceUrl(envName, '');
    }
  }
}

module.exports = { validateSecurityConfig, resolveServiceUrl };
