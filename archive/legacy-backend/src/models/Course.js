const mongoose = require('mongoose');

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
    assignedFaculty: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Faculty',
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (doc, ret) => {
        ret.id = ret._id.toString();
        ret.code = ret.courseCode;
        ret.name = ret.courseName;
        const getRefId = (val) => {
          if (!val) return '';
          if (typeof val === 'object') {
            return val.id || (val._id ? val._id.toString() : String(val));
          }
          return String(val);
        };
        ret.id = ret._id ? ret._id.toString() : ret.id;
        ret.code = ret.courseCode;
        ret.name = ret.courseName;
        ret.credits = String(ret.credits);
        ret.facultyId = getRefId(ret.assignedFaculty);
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
        ret.code = ret.courseCode;
        ret.name = ret.courseName;
        ret.credits = String(ret.credits);
        ret.facultyId = getRefId(ret.assignedFaculty);
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

courseSchema.index({ courseCode: 'text', courseName: 'text' });

module.exports = mongoose.model('Course', courseSchema);
