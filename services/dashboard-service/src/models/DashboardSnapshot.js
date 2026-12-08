const mongoose = require('mongoose');

/**
 * Stores read-only aggregated statistics snapshots for resilience and caching.
 */
const dashboardSnapshotSchema = new mongoose.Schema(
  {
    scopeKey: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    payload: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    fetchedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('DashboardSnapshot', dashboardSnapshotSchema);
