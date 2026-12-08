const mongoose = require('mongoose');

const attendanceSchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      required: [true, 'Student reference is required'],
      index: true,
    },
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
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
        const getRefId = (val) => {
          if (!val) return '';
          if (typeof val === 'object') {
            return val.id || (val._id ? val._id.toString() : String(val));
          }
          return String(val);
        };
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
        const getRefId = (val) => {
          if (!val) return '';
          if (typeof val === 'object') {
            return val.id || (val._id ? val._id.toString() : String(val));
          }
          return String(val);
        };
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

// Compound unique index ensuring no duplicate attendance for the same student, course, and date
attendanceSchema.index({ student: 1, course: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('Attendance', attendanceSchema);
