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

const attendanceSchema = new mongoose.Schema(
  {
    // Student ID owned by student-service
    student: {
      type: mongoose.Schema.Types.ObjectId,
      required: [true, 'Student reference is required'],
      index: true,
    },
    // Course ID owned by course-service
    course: {
      type: mongoose.Schema.Types.ObjectId,
      required: [true, 'Course reference is required'],
      index: true,
    },
    date: {
      type: String,
      required: [true, 'Date is required (YYYY-MM-DD)'],
      match: [/^\d{4}-\d{2}-\d{2}$/, 'Date must be formatted as YYYY-MM-DD'],
      index: true,
    },
    status: {
      type: String,
      required: [true, 'Status is required'],
      enum: {
        values: ['Present', 'Absent', 'Late'],
        message: 'Status must be Present, Absent, or Late',
      },
      default: 'Present',
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (doc, ret) => {
        ret.id = ret._id ? ret._id.toString() : ret.id;
        ret.studentId = getRefId(ret.student);
        ret.courseId = getRefId(ret.course);
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
    toObject: {
      virtuals: true,
      transform: (doc, ret) => {
        ret.id = ret._id ? ret._id.toString() : ret.id;
        ret.studentId = getRefId(ret.student);
        ret.courseId = getRefId(ret.course);
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

attendanceSchema.index({ student: 1, course: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('Attendance', attendanceSchema);
