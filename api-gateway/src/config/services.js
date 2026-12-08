const { resolveServiceUrl } = require('./security');

const getServiceTargets = () => ({
  auth: resolveServiceUrl('AUTH_SERVICE_URL', 'http://localhost:5001'),
  accounts: resolveServiceUrl('AUTH_SERVICE_URL', 'http://localhost:5001'),
  users: resolveServiceUrl('AUTH_SERVICE_URL', 'http://localhost:5001'),
  students: resolveServiceUrl('STUDENT_SERVICE_URL', 'http://localhost:5002'),
  faculty: resolveServiceUrl('FACULTY_SERVICE_URL', 'http://localhost:5003'),
  courses: resolveServiceUrl('COURSE_SERVICE_URL', 'http://localhost:5004'),
  attendance: resolveServiceUrl('ATTENDANCE_SERVICE_URL', 'http://localhost:5005'),
  announcements: resolveServiceUrl('ANNOUNCEMENT_SERVICE_URL', 'http://localhost:5006'),
  dashboard: resolveServiceUrl('DASHBOARD_SERVICE_URL', 'http://localhost:5007'),
});

const getServiceRegistry = () => {
  const targets = getServiceTargets();
  return [
    { name: 'auth-service', url: targets.auth, prefix: '/api/auth' },
    { name: 'student-service', url: targets.students, prefix: '/api/students' },
    { name: 'faculty-service', url: targets.faculty, prefix: '/api/faculty' },
    { name: 'course-service', url: targets.courses, prefix: '/api/courses' },
    { name: 'attendance-service', url: targets.attendance, prefix: '/api/attendance' },
    { name: 'announcement-service', url: targets.announcements, prefix: '/api/announcements' },
    { name: 'dashboard-service', url: targets.dashboard, prefix: '/api/dashboard' },
  ];
};

module.exports = { getServiceTargets, getServiceRegistry };
