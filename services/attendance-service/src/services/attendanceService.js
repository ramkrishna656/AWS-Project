const Attendance = require('../models/Attendance');
const { callService } = require('../utils/internalClient');
const logger = require('../utils/logger');
const { resolveServiceUrl } = require('../config/security');

const getStudentServiceUrl = () => resolveServiceUrl('STUDENT_SERVICE_URL', 'http://localhost:5002');
const getCourseServiceUrl = () => resolveServiceUrl('COURSE_SERVICE_URL', 'http://localhost:5004');

const calcRate = (records) => {
  if (!records || records.length === 0) return 0;
  const score = records.reduce((acc, r) => {
    if (r.status === 'Present') return acc + 1;
    if (r.status === 'Late') return acc + 0.5;
    return acc;
  }, 0);
  return Math.round((score / records.length) * 100);
};

class AttendanceService {
  async resolveStudentIdForUser(user, requestId = null) {
    if (!user) return null;
    if (user.studentProfile) return String(user.studentProfile);

    try {
      const res = await callService(
        getStudentServiceUrl(),
        `/internal/students/by-user?userId=${encodeURIComponent(user.id)}&email=${encodeURIComponent(user.email || '')}`,
        { requestId, timeoutMs: 2500 }
      );
      return res?.data?.id || null;
    } catch (err) {
      logger.warn(`Failed to resolve student profile via student-service: ${err.message}`);
      return null;
    }
  }

  async enrichRecords(records, requestId = null) {
    const jsonList = records.map((r) => (typeof r.toJSON === 'function' ? r.toJSON() : r));
    const studentIds = [...new Set(jsonList.map((r) => r.studentId).filter(Boolean))];
    const courseIds = [...new Set(jsonList.map((r) => r.courseId).filter(Boolean))];

    const [studentsMap, coursesMap] = await Promise.all([
      this.fetchBatchMap(getStudentServiceUrl(), '/internal/students/batch', studentIds, requestId),
      this.fetchBatchMap(getCourseServiceUrl(), '/internal/courses/batch', courseIds, requestId),
    ]);

    return jsonList.map((r) => ({
      ...r,
      student: studentsMap[r.studentId] || r.student,
      course: coursesMap[r.courseId] || r.course,
    }));
  }

  async fetchBatchMap(baseUrl, path, ids, requestId) {
    if (!ids.length) return {};
    try {
      const res = await callService(baseUrl, path, {
        method: 'POST',
        body: { ids },
        requestId,
        timeoutMs: 2500,
      });
      const list = res?.data || [];
      return list.reduce((acc, item) => {
        acc[item.id] = item;
        return acc;
      }, {});
    } catch (err) {
      logger.warn(`Batch enrichment from ${baseUrl}${path} failed: ${err.message}`);
      return {};
    }
  }

  async getAttendance(query = {}, user, requestId = null) {
    const {
      studentId,
      courseId,
      date,
      status,
      page = 1,
      limit = 100,
      sortBy = 'date',
      sortOrder = 'desc',
    } = query;

    const filter = {};

    if (user && user.role === 'student') {
      const resolvedStudentId = await this.resolveStudentIdForUser(user, requestId);
      if (!resolvedStudentId) {
        return { data: [], meta: { total: 0, page: 1, limit: Number(limit) || 100, totalPages: 1 } };
      }
      filter.student = resolvedStudentId;
    } else if (studentId && studentId.trim()) {
      filter.student = studentId.trim();
    }

    if (courseId && courseId.trim()) filter.course = courseId.trim();
    if (date && date.trim()) filter.date = date.trim();
    if (status && status.trim()) filter.status = status.trim();

    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 100;
    const skip = (pageNum - 1) * limitNum;
    const sort = { [sortBy]: sortOrder === 'desc' ? -1 : 1 };

    const [records, total] = await Promise.all([
      Attendance.find(filter).sort(sort).skip(skip).limit(limitNum),
      Attendance.countDocuments(filter),
    ]);

    const enriched = await this.enrichRecords(records, requestId);

    return {
      data: enriched,
      meta: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    };
  }

  async markAttendance(data, requestId = null) {
    const student = data.student || data.studentId;
    const course = data.course || data.courseId;
    const date = data.date;
    const status = data.status || 'Present';

    // Validate student & course exist via internal APIs (if reachable)
    await Promise.all([
      this.verifyEntityExists(getStudentServiceUrl(), `/internal/students/${student}`, 'Student', requestId),
      this.verifyEntityExists(getCourseServiceUrl(), `/internal/courses/${course}`, 'Course', requestId),
    ]);

    const existing = await Attendance.findOne({ student, course, date });
    if (existing) {
      const error = new Error('Attendance has already been marked for this student, course, and date.');
      error.statusCode = 409;
      throw error;
    }

    const record = await Attendance.create({ student, course, date, status });
    const [enriched] = await this.enrichRecords([record], requestId);
    return enriched;
  }

  async verifyEntityExists(baseUrl, path, label, requestId) {
    try {
      const res = await callService(baseUrl, path, { requestId, timeoutMs: 2500 });
      if (!res?.data) {
        const err = new Error(`${label} not found.`);
        err.statusCode = 404;
        throw err;
      }
    } catch (err) {
      if (err.statusCode === 404) throw err;
      logger.warn(`${label} existence check skipped due to upstream unavailability: ${err.message}`);
    }
  }

  async updateAttendance(id, data, requestId = null) {
    const record = await Attendance.findByIdAndUpdate(
      id,
      { status: data.status },
      { new: true, runValidators: true }
    );
    if (!record) {
      const error = new Error(`Attendance record not found with ID: ${id}`);
      error.statusCode = 404;
      throw error;
    }
    const [enriched] = await this.enrichRecords([record], requestId);
    return enriched;
  }

  async deleteAttendance(id) {
    const record = await Attendance.findByIdAndDelete(id);
    if (!record) {
      const error = new Error(`Attendance record not found with ID: ${id}`);
      error.statusCode = 404;
      throw error;
    }
    return { id, message: 'Attendance record deleted successfully' };
  }

  async calculatePercentage(query = {}, user, requestId = null) {
    const filter = {};
    if (user && user.role === 'student') {
      const resolvedStudentId = await this.resolveStudentIdForUser(user, requestId);
      if (!resolvedStudentId) {
        return { total: 0, present: 0, late: 0, absent: 0, percentage: 0 };
      }
      filter.student = resolvedStudentId;
    } else if (query.studentId) {
      filter.student = query.studentId;
    }
    if (query.courseId) filter.course = query.courseId;

    const records = await Attendance.find(filter).lean();
    const present = records.filter((r) => r.status === 'Present').length;
    const late = records.filter((r) => r.status === 'Late').length;
    const absent = records.filter((r) => r.status === 'Absent').length;

    return {
      total: records.length,
      present,
      late,
      absent,
      percentage: calcRate(records),
    };
  }

  async generateReport(query = {}, requestId = null) {
    const filter = {};
    if (query.courseId) filter.course = query.courseId;
    if (query.studentId) filter.student = query.studentId;
    if (query.startDate || query.endDate) {
      filter.date = {};
      if (query.startDate) filter.date.$gte = query.startDate;
      if (query.endDate) filter.date.$lte = query.endDate;
    }

    const records = await Attendance.find(filter).lean();
    const courseIds = [...new Set(records.map((r) => r.course.toString()))];
    const coursesMap = await this.fetchBatchMap(getCourseServiceUrl(), '/internal/courses/batch', courseIds, requestId);

    const byCourse = {};
    for (const r of records) {
      const cid = r.course.toString();
      if (!byCourse[cid]) byCourse[cid] = [];
      byCourse[cid].push(r);
    }

    const courseReports = Object.entries(byCourse).map(([cid, list]) => ({
      courseId: cid,
      courseCode: coursesMap[cid]?.code || coursesMap[cid]?.courseCode || cid,
      courseName: coursesMap[cid]?.name || coursesMap[cid]?.courseName || '',
      totalRecords: list.length,
      present: list.filter((x) => x.status === 'Present').length,
      late: list.filter((x) => x.status === 'Late').length,
      absent: list.filter((x) => x.status === 'Absent').length,
      attendanceRate: calcRate(list),
    }));

    return {
      overallRate: calcRate(records),
      totalRecords: records.length,
      byCourse: courseReports,
    };
  }

  async getStatsSummary({ studentId, userId, email } = {}, requestId = null) {
    const allAttendance = await Attendance.find().lean();
    const overallAttendanceRate = calcRate(allAttendance);

    let resolvedStudentId = studentId || null;
    if (!resolvedStudentId && (userId || email)) {
      resolvedStudentId = await this.resolveStudentIdForUser({ id: userId, email }, requestId);
    }

    let userAttendanceRate = 0;
    let userCoursesCount = 0;
    if (resolvedStudentId) {
      const studentRecords = allAttendance.filter(
        (a) => (a.student ? a.student.toString() : '') === String(resolvedStudentId)
      );
      userAttendanceRate = calcRate(studentRecords);
      userCoursesCount = new Set(studentRecords.map((a) => (a.course ? a.course.toString() : ''))).size;
    }

    const byDateMap = {};
    for (const record of allAttendance) {
      if (!byDateMap[record.date]) byDateMap[record.date] = [];
      byDateMap[record.date].push(record);
    }

    const attendanceTrend = Object.entries(byDateMap)
      .sort(([dateA], [dateB]) => dateA.localeCompare(dateB))
      .slice(-7)
      .map(([date, records]) => ({
        date: date.slice(5),
        fullDate: date,
        rate: calcRate(records),
        total: records.length,
      }));

    return {
      totalRecords: allAttendance.length,
      overallAttendanceRate,
      userAttendanceRate,
      userCoursesCount,
      attendanceTrend,
    };
  }

  async deleteByStudent(studentId) {
    const result = await Attendance.deleteMany({ student: studentId });
    return { deletedCount: result.deletedCount };
  }

  async deleteByCourse(courseId) {
    const result = await Attendance.deleteMany({ course: courseId });
    return { deletedCount: result.deletedCount };
  }
}

module.exports = new AttendanceService();
