const mongoose = require('mongoose');

const studentSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Student name is required'],
      trim: true,
      maxlength: [100, 'Name cannot exceed 100 characters'],
    },
    studentId: {
      type: String,
      required: [true, 'Student ID / Roll No is required'],
      unique: true,
      trim: true,
      uppercase: true,
      index: true,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please enter a valid email address'],
    },
    department: {
      type: String,
      required: [true, 'Department is required'],
      trim: true,
    },
    semester: {
      type: Number,
      min: [1, 'Semester must be between 1 and 8'],
      max: [8, 'Semester must be between 1 and 8'],
      default: 1,
    },
    year: {
      type: String,
      default: '1',
      trim: true,
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    enrollmentDate: {
      type: Date,
      default: Date.now,
    },
    status: {
      type: String,
      enum: {
        values: ['Active', 'Inactive', 'Graduated', 'Suspended'],
        message: 'Status must be Active, Inactive, Graduated, or Suspended',
      },
      default: 'Active',
      index: true,
    },
    // Linked Auth Service user ID (no cross-DB Mongoose populate)
    user: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (doc, ret) => {
        ret.id = ret._id.toString();
        ret.rollNo = ret.studentId;
        ret.userId = ret.user ? ret.user.toString() : '';
        if (ret.createdAt) {
          ret.createdAt =
            ret.createdAt instanceof Date
              ? ret.createdAt.toISOString().slice(0, 10)
              : String(ret.createdAt).slice(0, 10);
        }
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
    toObject: {
      virtuals: true,
      transform: (doc, ret) => {
        ret.id = ret._id.toString();
        ret.rollNo = ret.studentId;
        ret.userId = ret.user ? ret.user.toString() : '';
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

studentSchema.index({ name: 'text', studentId: 'text', email: 'text' });

module.exports = mongoose.model('Student', studentSchema);
