const User = require('../models/User');
const Student = require('../models/Student');
const Faculty = require('../models/Faculty');

class UserService {
  async getAllUsers() {
    const users = await User.find()
      .populate('studentProfile', 'name studentId rollNo department')
      .populate('facultyProfile', 'name employeeId department')
      .sort({ createdAt: 1 });

    return users.map((u) => u.toJSON());
  }

  async createUser(data) {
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
      const student = await Student.findById(recordId);
      if (!student) {
        const error = new Error(`Student record not found with ID: ${recordId}`);
        error.statusCode = 404;
        throw error;
      }
      studentProfile = student._id;
    } else if (role === 'faculty' && recordId) {
      const faculty = await Faculty.findById(recordId);
      if (!faculty) {
        const error = new Error(`Faculty record not found with ID: ${recordId}`);
        error.statusCode = 404;
        throw error;
      }
      facultyProfile = faculty._id;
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

    // Link the created user back to the student or faculty record
    if (studentProfile) {
      await Student.findByIdAndUpdate(studentProfile, { user: user._id });
    } else if (facultyProfile) {
      await Faculty.findByIdAndUpdate(facultyProfile, { user: user._id });
    }

    return user.toJSON();
  }

  async deleteUser(userId, currentUserId) {
    if (String(userId) === String(currentUserId)) {
      const error = new Error('You cannot delete your own administrator account.');
      error.statusCode = 400;
      throw error;
    }

    const user = await User.findById(userId);
    if (!user) {
      const error = new Error(`User not found with ID: ${userId}`);
      error.statusCode = 404;
      throw error;
    }

    // Unlink records without deleting student/faculty entity
    await Promise.all([
      Student.updateMany({ user: userId }, { $set: { user: null } }),
      Faculty.updateMany({ user: userId }, { $set: { user: null } }),
      User.findByIdAndDelete(userId),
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
    })
      .populate('studentProfile')
      .populate('facultyProfile');

    if (!user) {
      const error = new Error('User profile not found.');
      error.statusCode = 404;
      throw error;
    }

    return user.toJSON();
  }
}

module.exports = new UserService();
