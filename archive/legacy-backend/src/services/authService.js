const User = require('../models/User');
const { generateToken } = require('../utils/jwt');

class AuthService {
  async login(email, password) {
    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail })
      .select('+passwordHash')
      .populate('studentProfile')
      .populate('facultyProfile');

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

    const token = generateToken({
      id: user.id,
      email: user.email,
      role: user.role,
      name: user.name,
    });

    return {
      user: user.toJSON(),
      token,
    };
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

    const token = generateToken({
      id: user.id,
      email: user.email,
      role: user.role,
      name: user.name,
    });

    return {
      user: user.toJSON(),
      token,
    };
  }

  async getCurrentUser(userId) {
    const user = await User.findById(userId)
      .populate('studentProfile')
      .populate('facultyProfile');

    if (!user) {
      const error = new Error('User not found');
      error.statusCode = 404;
      throw error;
    }

    return user.toJSON();
  }
}

module.exports = new AuthService();
