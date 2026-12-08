const mongoose = require('mongoose');

const announcementSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Announcement title is required'],
      trim: true,
      maxlength: [200, 'Title cannot exceed 200 characters'],
    },
    content: {
      type: String,
      required: [true, 'Announcement content is required'],
      trim: true,
    },
    category: {
      type: String,
      trim: true,
      default: 'General',
    },
    author: {
      type: String,
      trim: true,
      default: 'Campus Administration',
    },
    visibility: {
      type: String,
      enum: {
        values: ['all', 'students', 'faculty', 'admin'],
        message: 'Visibility must be all, students, faculty, or admin',
      },
      default: 'all',
      index: true,
    },
    isPublished: {
      type: Boolean,
      default: true,
      index: true,
    },
    publishedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (doc, ret) => {
        ret.id = ret._id.toString();
        ret.date = ret.publishedAt ? ret.publishedAt.toISOString().slice(0, 10) : '';
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
    toObject: {
      virtuals: true,
      transform: (doc, ret) => {
        ret.id = ret._id.toString();
        ret.date = ret.publishedAt ? ret.publishedAt.toISOString().slice(0, 10) : '';
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

announcementSchema.index({ title: 'text', content: 'text', category: 'text' });

module.exports = mongoose.model('Announcement', announcementSchema);
