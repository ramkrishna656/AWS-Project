const DashboardSnapshot = require('../models/DashboardSnapshot');
const { callService } = require('../utils/internalClient');
const logger = require('../utils/logger');
const { resolveServiceUrl } = require('../config/security');

const getStudentServiceUrl = () => resolveServiceUrl('STUDENT_SERVICE_URL', 'http://localhost:5002');
const getFacultyServiceUrl = () => resolveServiceUrl('FACULTY_SERVICE_URL', 'http://localhost:5003');
const getCourseServiceUrl = () => resolveServiceUrl('COURSE_SERVICE_URL', 'http://localhost:5004');
const getAttendanceServiceUrl = () => resolveServiceUrl('ATTENDANCE_SERVICE_URL', 'http://localhost:5005');
const getAnnouncementServiceUrl = () => resolveServiceUrl('ANNOUNCEMENT_SERVICE_URL', 'http://localhost:5006');

class DashboardService {
  async getDashboardStats(user, { requestId = null, forceRefresh = false } = {}) {
    const isStudent = user && user.role === 'student';
    const scopeKey = isStudent ? `student:${user.id}` : `role:${user?.role || 'admin'}`;

    const cachedDoc = !forceRefresh ? await DashboardSnapshot.findOne({ scopeKey }).lean() : null;
    const cached = cachedDoc?.payload || null;

    const attendanceQuery = new URLSearchParams();
    if (isStudent) {
      if (user.studentProfile) attendanceQuery.set('studentId', String(user.studentProfile));
      if (user.id) attendanceQuery.set('userId', String(user.id));
      if (user.email) attendanceQuery.set('email', String(user.email));
    }

    const [studentRes, facultyRes, courseRes, attendanceRes, announcementRes] = await Promise.allSettled([
      callService(getStudentServiceUrl(), '/internal/students/stats', { requestId }),
      callService(getFacultyServiceUrl(), '/internal/faculty/stats', { requestId }),
      callService(getCourseServiceUrl(), '/internal/courses/stats', { requestId }),
      callService(
        getAttendanceServiceUrl(),
        `/internal/attendance/stats${attendanceQuery.toString() ? `?${attendanceQuery.toString()}` : ''}`,
        { requestId }
      ),
      callService(
        getAnnouncementServiceUrl(),
        `/internal/announcements/recent?limit=4&role=${encodeURIComponent(user?.role || 'admin')}`,
        { requestId }
      ),
    ]);

    const serviceStatus = {
      studentService: studentRes.status === 'fulfilled' ? 'ok' : 'degraded',
      facultyService: facultyRes.status === 'fulfilled' ? 'ok' : 'degraded',
      courseService: courseRes.status === 'fulfilled' ? 'ok' : 'degraded',
      attendanceService: attendanceRes.status === 'fulfilled' ? 'ok' : 'degraded',
      announcementService: announcementRes.status === 'fulfilled' ? 'ok' : 'degraded',
    };

    if (studentRes.status === 'rejected') logger.warn(`student-service stats failed: ${studentRes.reason?.message}`);
    if (facultyRes.status === 'rejected') logger.warn(`faculty-service stats failed: ${facultyRes.reason?.message}`);
    if (courseRes.status === 'rejected') logger.warn(`course-service stats failed: ${courseRes.reason?.message}`);
    if (attendanceRes.status === 'rejected') logger.warn(`attendance-service stats failed: ${attendanceRes.reason?.message}`);
    if (announcementRes.status === 'rejected') logger.warn(`announcement-service stats failed: ${announcementRes.reason?.message}`);

    const sData = studentRes.status === 'fulfilled' ? studentRes.value?.data : null;
    const fData = facultyRes.status === 'fulfilled' ? facultyRes.value?.data : null;
    const cData = courseRes.status === 'fulfilled' ? courseRes.value?.data : null;
    const aData = attendanceRes.status === 'fulfilled' ? attendanceRes.value?.data : null;
    const nData = announcementRes.status === 'fulfilled' ? announcementRes.value?.data : null;

    const totalStudents = sData?.totalStudents ?? cached?.summary?.totalStudents ?? 0;
    const totalFaculty = fData?.totalFaculty ?? cached?.summary?.totalFaculty ?? 0;
    const totalCourses = cData?.totalCourses ?? cached?.summary?.totalCourses ?? 0;
    const totalEnrollments = cData?.totalEnrollments ?? cached?.summary?.totalEnrollments ?? 0;

    const studentCoursesCount = aData?.userCoursesCount ?? cached?.summary?.totalCourses ?? totalCourses;
    const attendanceRate = isStudent
      ? (aData?.userAttendanceRate ?? cached?.summary?.attendanceRate ?? 0)
      : (aData?.overallAttendanceRate ?? cached?.summary?.attendanceRate ?? 0);

    const payload = {
      summary: {
        totalStudents,
        totalFaculty,
        totalCourses: isStudent ? studentCoursesCount : totalCourses,
        totalEnrollments,
        attendanceRate,
      },
      attendanceTrend: aData?.attendanceTrend ?? cached?.attendanceTrend ?? [],
      enrollmentByDepartment: sData?.enrollmentByDepartment ?? cached?.enrollmentByDepartment ?? [],
      recentAnnouncements: nData?.recentAnnouncements ?? cached?.recentAnnouncements ?? [],
      recentRegistrations: sData?.recentRegistrations ?? cached?.recentRegistrations ?? [],
      serviceStatus,
    };

    // Persist snapshot when at least one upstream service succeeded
    const anyFulfilled = Object.values(serviceStatus).some((st) => st === 'ok');
    if (anyFulfilled) {
      try {
        await DashboardSnapshot.findOneAndUpdate(
          { scopeKey },
          { scopeKey, payload, fetchedAt: new Date() },
          { upsert: true, new: true }
        );
      } catch (cacheErr) {
        logger.warn(`Failed to update dashboard snapshot cache: ${cacheErr.message}`);
      }
    }

    return payload;
  }
}

module.exports = new DashboardService();
