const User = require('../models/User');
const { callService } = require('../utils/internalClient');
const { enqueueAndDispatch } = require('./outboxProcessor');
const logger = require('../utils/logger');
const { resolveServiceUrl } = require('../config/security');

const getStudentServiceUrl = () => resolveServiceUrl('STUDENT_SERVICE_URL', 'http://localhost:5002');
const getFacultyServiceUrl = () => resolveServiceUrl('FACULTY_SERVICE_URL', 'http://localhost:5003');

class UserService {
  async getAllUsers(requestId = null) {
    const users = await User.find().sort({ createdAt: 1 });
    const rawUsers = users.map((u) => u.toJSON());

    const studentIds = [...new Set(rawUsers.map((u) => u.studentProfile).filter(Boolean).map(String))];
    const facultyIds = [...new Set(rawUsers.map((u) => u.facultyProfile).filter(Boolean).map(String))];

    const [studentsMap, facultyMap] = await Promise.all([
      this.fetchBatchMap(getStudentServiceUrl(), '/internal/students/batch', studentIds, requestId),
      this.fetchBatchMap(getFacultyServiceUrl(), '/internal/faculty/batch', facultyIds, requestId),
    ]);

    return rawUsers.map((u) => {
      const copy = { ...u };
      if (copy.studentProfile && studentsMap[String(copy.studentProfile)]) {
        copy.studentProfile = studentsMap[String(copy.studentProfile)];
      }
      if (copy.facultyProfile && facultyMap[String(copy.facultyProfile)]) {
        copy.facultyProfile = facultyMap[String(copy.facultyProfile)];
      }
      return copy;
    });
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

  async createUser(data, requestId = null) {
    const { name, fullName, email, password, role = 'student', recordId } = data;
    const userName = (name || fullName || '').trim();
    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      const error = new Error(`An account with email ${email} already exists.`);
      error.statusCode = 409;
      throw error;
    }

    if (role !== 'admin' && !recordId) {
      const error = new Error(`Please select a ${role} profile to link to this account.`);
      error.statusCode = 400;
      throw error;
    }

    let studentProfile = null;
    let facultyProfile = null;

    if (role === 'student' && recordId) {
      const res = await callService(getStudentServiceUrl(), `/internal/students/${recordId}`, {
        requestId,
      });
      if (!res?.data) {
        const error = new Error(`Student record not found with ID: ${recordId}`);
        error.statusCode = 404;
        throw error;
      }
      studentProfile = recordId;
    } else if (role === 'faculty' && recordId) {
      const res = await callService(getFacultyServiceUrl(), `/internal/faculty/${recordId}`, {
        requestId,
      });
      if (!res?.data) {
        const error = new Error(`Faculty record not found with ID: ${recordId}`);
        error.statusCode = 404;
        throw error;
      }
      facultyProfile = recordId;
    }

    const passwordHash = await User.hashPassword(password);
    const user = await User.create({
      name: userName,
      email: normalizedEmail,
      passwordHash,
      role,
      studentProfile,
      facultyProfile,
    });

    // Durably persist and dispatch link-user event so transient downstream outages self-heal
    if (studentProfile) {
      await enqueueAndDispatch([
        {
          eventType: 'user.linked.student',
          targetService: 'student-service',
          method: 'PATCH',
          path: `/internal/students/${studentProfile}/link-user`,
          payload: { userId: user.id },
          requestId,
        },
      ]);
    } else if (facultyProfile) {
      await enqueueAndDispatch([
        {
          eventType: 'user.linked.faculty',
          targetService: 'faculty-service',
          method: 'PATCH',
          path: `/internal/faculty/${facultyProfile}/link-user`,
          payload: { userId: user.id },
          requestId,
        },
      ]);
    }

    return user.toJSON();
  }

  async deleteUser(userId, currentUserId, requestId = null) {
    if (String(userId) === String(currentUserId)) {
      const error = new Error('You cannot delete your own administrator account.');
      error.statusCode = 400;
      throw error;
    }

    const user = await User.findByIdAndDelete(userId);
    if (!user) {
      const error = new Error(`User not found with ID: ${userId}`);
      error.statusCode = 404;
      throw error;
    }

    // Durably persist and dispatch cleanup events to student-service & faculty-service
    await enqueueAndDispatch([
      {
        eventType: 'user.deleted',
        targetService: 'student-service',
        method: 'PATCH',
        path: `/internal/students/unlink-user/${userId}`,
        requestId,
      },
      {
        eventType: 'user.deleted',
        targetService: 'faculty-service',
        method: 'PATCH',
        path: `/internal/faculty/unlink-user/${userId}`,
        requestId,
      },
    ]);

    return { id: userId, message: 'User account removed successfully' };
  }

  async updateProfile(userId, data) {
    const updates = {};
    if (data.name) updates.name = data.name.trim();
    if (data.phone !== undefined) updates.phone = data.phone.trim();

    const user = await User.findByIdAndUpdate(userId, updates, {
      new: true,
      runValidators: true,
    });

    if (!user) {
      const error = new Error('User profile not found.');
      error.statusCode = 404;
      throw error;
    }

    return user.toJSON();
  }

  async unlinkStudentProfile(studentId) {
    const result = await User.updateMany(
      { studentProfile: studentId },
      { $set: { studentProfile: null } }
    );
    return { modifiedCount: result.modifiedCount };
  }

  async unlinkFacultyProfile(facultyId) {
    const result = await User.updateMany(
      { facultyProfile: facultyId },
      { $set: { facultyProfile: null } }
    );
    return { modifiedCount: result.modifiedCount };
  }

  async getUserById(userId) {
    const user = await User.findById(userId);
    if (!user) {
      const error = new Error(`User not found with ID: ${userId}`);
      error.statusCode = 404;
      throw error;
    }
    return user.toJSON();
  }
}

module.exports = new UserService();
