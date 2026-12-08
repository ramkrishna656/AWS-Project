const mongoose = require('mongoose');

const outboxEventSchema = new mongoose.Schema(
  {
    eventId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    eventType: {
      type: String,
      required: true,
      index: true,
    },
    targetService: {
      type: String,
      required: true,
    },
    method: {
      type: String,
      required: true,
      enum: ['POST', 'PUT', 'PATCH', 'DELETE'],
    },
    path: {
      type: String,
      required: true,
    },
    payload: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    requestId: {
      type: String,
      default: null,
    },
    status: {
      type: String,
      enum: ['pending', 'processing', 'completed', 'failed'],
      default: 'pending',
      index: true,
    },
    attempts: {
      type: Number,
      default: 0,
    },
    maxAttempts: {
      type: Number,
      default: () => parseInt(process.env.OUTBOX_MAX_ATTEMPTS, 10) || 10,
    },
    nextRetryAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    lastError: {
      type: String,
      default: '',
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

outboxEventSchema.index({ status: 1, nextRetryAt: 1 });

module.exports = mongoose.model('OutboxEvent', outboxEventSchema);
  