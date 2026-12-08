const mongoose = require('mongoose');

const getRefId = (val) => {
  if (!val) return '';
  if (typeof val === 'string') return val;
  if (typeof val.toHexString === 'function') return val.toHexString();
  if (typeof val === 'object') {
    if (typeof val.id === 'string') return val.id;
    if (val._id) return getRefId(val._id);
    return String(val);
  }
  return String(val);
};

const courseSchema = new mongoose.Schema(
  {
    courseCode: {
      type: String,
      required: [true, 'Course code is required'],
      unique: true,
      trim: true,
      uppercase: true,
      index: true,
    },
    courseName: {
      type: String,
      required: [true, 'Course name is required'],
      trim: true,
      maxlength: [150, 'Course name cannot exceed 150 characters'],
    },
    department: {
      type: String,
      required: [true, 'Department is required'],
      trim: true,
    },
    credits: {
      type: Number,
      required: [true, 'Credits are required'],
      min: [1, 'Credits must be at least 1'],
      max: [10, 'Credits cannot exceed 10'],
      default: 3,
    },
    // Faculty ID owned by faculty-service
    assignedFaculty: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    // Student IDs owned by student-service
    enrolledStudents: [
      {
        type: mongoose.Schema.Types.ObjectId,
      },
    ],
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (doc, ret) => {
        ret.id = ret._id ? ret._id.toString() : ret.id;
        ret.code = ret.courseCode;
        ret.name = ret.courseName;
        ret.credits = String(ret.credits);
        ret.facultyId = getRefId(ret.assignedFaculty);
        ret.enrolledStudents = Array.isArray(ret.enrolledStudents)
          ? ret.enrolledStudents.map((s) => s.toString())
          : [];
        ret.enrolledCount = ret.enrolledStudents.length;
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
    toObject: {
      virtuals: true,
      transform: (doc, ret) => {
        ret.id = ret._id ? ret._id.toString() : ret.id;
        ret.code = ret.courseCode;
        ret.name = ret.courseName;
        ret.credits = String(ret.credits);
        ret.facultyId = getRefId(ret.assignedFaculty);
        ret.enrolledStudents = Array.isArray(ret.enrolledStudents)
          ? ret.enrolledStudents.map((s) => s.toString())
          : [];
        ret.enrolledCount = ret.enrolledStudents.length;
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

courseSchema.index({ courseCode: 'text', courseName: 'text' });

module.exports = mongoose.model('Course', courseSchema);
