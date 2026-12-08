const User = require('../models/User');
const { generateToken, verifyToken } = require('../utils/jwt');
const { callService } = require('../utils/internalClient');
const logger = require('../utils/logger');
const { resolveServiceUrl } = require('../config/security');

const getStudentServiceUrl = () => resolveServiceUrl('STUDENT_SERVICE_URL', 'http://localhost:5002');
const getFacultyServiceUrl = () => resolveServiceUrl('FACULTY_SERVICE_URL', 'http://localhost:5003');

class AuthService {
  buildTokenPayload(user) {
    return {
      id: user.id,
      email: user.email,
      role: user.role,
      name: user.name,
      studentProfile: user.studentProfile ? user.studentProfile.toString() : null,
      facultyProfile: user.facultyProfile ? user.facultyProfile.toString() : null,
    };
  }

  async enrichUserProfile(userJson, requestId = null) {
    const result = { ...userJson };
    if (result.studentProfile && typeof result.studentProfile !== 'object') {
      try {
        const res = await callService(
          getStudentServiceUrl(),
          `/internal/students/${result.studentProfile}`,
          { requestId, timeoutMs: 2000, retries: 1 }
        );
        if (res?.data) {
          result.studentProfile = res.data;
        }
      } catch (err) {
        logger.warn(`Could not enrich studentProfile ${result.studentProfile}: ${err.message}`);
      }
    }
    if (result.facultyProfile && typeof result.facultyProfile !== 'object') {
      try {
        const res = await callService(
          getFacultyServiceUrl(),
          `/internal/faculty/${result.facultyProfile}`,
          { requestId, timeoutMs: 2000, retries: 1 }
        );
        if (res?.data) {
          result.facultyProfile = res.data;
        }
      } catch (err) {
        logger.warn(`Could not enrich facultyProfile ${result.facultyProfile}: ${err.message}`);
      }
    }
    return result;
  }

  async login(email, password, requestId = null) {
    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');

    if (!user) {
      const error = new Error('Invalid email or password');
      error.statusCode = 401;
      throw error;
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      const error = new Error('Invalid email or password');
      error.statusCode = 401;
      throw error;
    }

    const token = generateToken(this.buildTokenPayload(user));
    const enrichedUser = await this.enrichUserProfile(user.toJSON(), requestId);

    return { user: enrichedUser, token };
  }

  async getSetupStatus() {
    const adminCount = await User.countDocuments({ role: 'admin' });
    return {
      needsSetup: adminCount === 0,
      adminCount,
    };
  }

  async createFirstAdmin({ name, fullName, email, password }) {
    const adminName = (name || fullName || '').trim();
    const normalizedEmail = email.trim().toLowerCase();

    const adminCount = await User.countDocuments({ role: 'admin' });
    if (adminCount > 0) {
      const error = new Error('Administrator setup is already completed. Please log in.');
      error.statusCode = 400;
      throw error;
    }

    const passwordHash = await User.hashPassword(password);
    const user = await User.create({
      name: adminName,
      email: normalizedEmail,
      passwordHash,
      role: 'admin',
    });

    const token = generateToken(this.buildTokenPayload(user));

    return {
      user: user.toJSON(),
      token,
    };
  }

  async getCurrentUser(userId, requestId = null) {
    const user = await User.findById(userId);
    if (!user) {
      const error = new Error('User not found');
      error.statusCode = 404;
      throw error;
    }
    return this.enrichUserProfile(user.toJSON(), requestId);
  }

  async verifyAccessToken(token) {
    const decoded = verifyToken(token);
    const user = await User.findById(decoded.id);
    if (!user) {
      const error = new Error('User account no longer exists.');
      error.statusCode = 401;
      throw error;
    }
    return {
      valid: true,
      user: this.buildTokenPayload(user),
    };
  }
}

module.exports = new AuthService();
