const path = require('path');

const root = path.resolve(__dirname, '..');
const services = [
  'auth-service', 'student-service', 'faculty-service', 'course-service',
  'attendance-service', 'announcement-service', 'dashboard-service',
];
const uriNames = [
  'MONGODB_URI', 'MONGO_URI', 'AUTH_MONGODB_URI', 'STUDENT_MONGODB_URI',
  'FACULTY_MONGODB_URI', 'COURSE_MONGODB_URI', 'ATTENDANCE_MONGODB_URI',
  'ANNOUNCEMENT_MONGODB_URI', 'DASHBOARD_MONGODB_URI',
];
const serviceUrlNames = [
  'AUTH_SERVICE_URL', 'STUDENT_SERVICE_URL', 'FACULTY_SERVICE_URL',
  'COURSE_SERVICE_URL', 'ATTENDANCE_SERVICE_URL', 'ANNOUNCEMENT_SERVICE_URL', 'DASHBOARD_SERVICE_URL',
];
const envNames = ['NODE_ENV', 'JWT_SECRET', 'INTERNAL_SERVICE_SECRET', ...uriNames, ...serviceUrlNames];
const saved = Object.fromEntries(envNames.map((name) => [name, process.env[name]]));
const jwtSecret = 'jwt_test_0123456789_ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const internalSecret = 'internal_test_9876543210_zyxwvutsrqponmlkjihgfedcba';

beforeEach(() => {
  process.env.NODE_ENV = 'test';
  for (const name of uriNames) delete process.env[name];
  for (const name of serviceUrlNames) delete process.env[name];
  process.env.JWT_SECRET = jwtSecret;
  process.env.INTERNAL_SERVICE_SECRET = internalSecret;
});

afterAll(() => {
  for (const name of envNames) {
    if (saved[name] === undefined) delete process.env[name];
    else process.env[name] = saved[name];
  }
});

describe('startup security configuration', () => {
  it('requires strong, separate secrets and a valid MongoDB URI for every domain service', () => {
    for (const service of services) {
      const { validateSecurityConfig } = require(path.join(root, 'services', service, 'src/config/security.js'));
      expect(() => validateSecurityConfig()).toThrow(/MongoDB URI/);

      process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/smart_campus_test';
      expect(() => validateSecurityConfig()).not.toThrow();
      delete process.env.MONGODB_URI;

      process.env.JWT_SECRET = 'REPLACE_ME';
      expect(() => validateSecurityConfig()).toThrow(/JWT_SECRET/);
      process.env.JWT_SECRET = jwtSecret;

      process.env.INTERNAL_SERVICE_SECRET = jwtSecret;
      expect(() => validateSecurityConfig()).toThrow(/must be different/);
      process.env.INTERNAL_SERVICE_SECRET = internalSecret;
    }
  });

  it('requires a strong JWT secret and explicit downstream service URLs in production', () => {
    const gateway = require(path.join(root, 'api-gateway/src/config/security.js'));
    process.env.JWT_SECRET = 'REPLACE_ME';
    expect(() => gateway.validateSecurityConfig()).toThrow(/JWT_SECRET/);
    process.env.JWT_SECRET = jwtSecret;
    expect(() => gateway.validateSecurityConfig()).not.toThrow();

    process.env.NODE_ENV = 'production';
    expect(() => gateway.validateSecurityConfig()).toThrow(/NODE_ENV=production/);

    process.env.AUTH_SERVICE_URL = 'http://auth-service.smart-campus.local:5001';
    process.env.STUDENT_SERVICE_URL = 'http://student-service.smart-campus.local:5002';
    process.env.FACULTY_SERVICE_URL = 'http://faculty-service.smart-campus.local:5003';
    process.env.COURSE_SERVICE_URL = 'http://course-service.smart-campus.local:5004';
    process.env.ATTENDANCE_SERVICE_URL = 'http://attendance-service.smart-campus.local:5005';
    process.env.ANNOUNCEMENT_SERVICE_URL = 'http://announcement-service.smart-campus.local:5006';
    process.env.DASHBOARD_SERVICE_URL = 'http://dashboard-service.smart-campus.local:5007';
    expect(() => gateway.validateSecurityConfig()).not.toThrow();

    delete process.env.STUDENT_SERVICE_URL;
    process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/smart_campus_test';
    const dashboardSec = require(path.join(root, 'services/dashboard-service/src/config/security.js'));
    expect(() => dashboardSec.validateSecurityConfig()).toThrow(/STUDENT_SERVICE_URL/);
    process.env.STUDENT_SERVICE_URL = 'http://student-service.smart-campus.local:5002';
    expect(() => dashboardSec.validateSecurityConfig()).not.toThrow();
  });
});
