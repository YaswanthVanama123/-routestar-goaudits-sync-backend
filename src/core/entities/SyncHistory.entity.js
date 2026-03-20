const mongoose = require('mongoose');
const { SYNC_STATUS, SYNC_TYPE } = require('../../shared/constants');

const syncHistorySchema = new mongoose.Schema(
  {
    syncType: {
      type: String,
      enum: Object.values(SYNC_TYPE),
      required: [true, 'Sync type is required'],
      index: true,
    },
    status: {
      type: String,
      enum: Object.values(SYNC_STATUS),
      default: SYNC_STATUS.PENDING,
      index: true,
    },
    startedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    completedAt: {
      type: Date,
    },
    totalRecords: {
      type: Number,
      default: 0,
      min: 0,
    },
    successCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    failureCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    errors: [
      {
        record: String,
        error: String,
        timestamp: {
          type: Date,
          default: Date.now,
        },
      },
    ],
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

syncHistorySchema.virtual('duration').get(function() {
  if (!this.completedAt || !this.startedAt) return null;
  return Math.round((this.completedAt - this.startedAt) / 1000);
});

syncHistorySchema.virtual('successRate').get(function() {
  if (!this.totalRecords || this.totalRecords === 0) return 0;
  return Math.round((this.successCount / this.totalRecords) * 100);
});

syncHistorySchema.virtual('isCompleted').get(function() {
  return this.status === SYNC_STATUS.COMPLETED || this.status === SYNC_STATUS.FAILED;
});

syncHistorySchema.index({ syncType: 1, status: 1 });
syncHistorySchema.index({ startedAt: -1 });
syncHistorySchema.index({ createdAt: -1 });

syncHistorySchema.methods.markAsRunning = function() {
  this.status = SYNC_STATUS.RUNNING;
  this.startedAt = new Date();
  return this.save();
};

syncHistorySchema.methods.markAsCompleted = function(results) {
  this.status = SYNC_STATUS.COMPLETED;
  this.completedAt = new Date();
  this.totalRecords = results.totalRecords || 0;
  this.successCount = results.successCount || 0;
  this.failureCount = results.failureCount || 0;
  if (results.metadata) {
    this.metadata = { ...this.metadata, ...results.metadata };
  }
  return this.save();
};

syncHistorySchema.methods.markAsFailed = function(error) {
  this.status = SYNC_STATUS.FAILED;
  this.completedAt = new Date();
  this.errors.push({
    error: error.message || String(error),
    timestamp: new Date(),
  });
  return this.save();
};

syncHistorySchema.methods.addError = function(record, error) {
  this.errors.push({
    record,
    error: error.message || String(error),
    timestamp: new Date(),
  });
  this.failureCount += 1;
  return this.save();
};

syncHistorySchema.statics.findRecent = function(limit = 10) {
  return this.find().sort({ startedAt: -1 }).limit(limit);
};

syncHistorySchema.statics.findByType = function(syncType) {
  return this.find({ syncType }).sort({ startedAt: -1 });
};

syncHistorySchema.statics.getLastSync = function(syncType) {
  return this.findOne({ syncType, status: SYNC_STATUS.COMPLETED }).sort({ completedAt: -1 });
};

syncHistorySchema.statics.getStats = async function() {
  const [stats] = await this.aggregate([
    {
      $facet: {
        total: [{ $count: 'count' }],
        completed: [{ $match: { status: SYNC_STATUS.COMPLETED } }, { $count: 'count' }],
        failed: [{ $match: { status: SYNC_STATUS.FAILED } }, { $count: 'count' }],
        running: [{ $match: { status: SYNC_STATUS.RUNNING } }, { $count: 'count' }],
        averageDuration: [
          {
            $match: {
              status: SYNC_STATUS.COMPLETED,
              completedAt: { $ne: null },
            },
          },
          {
            $project: {
              duration: {
                $divide: [{ $subtract: ['$completedAt', '$startedAt'] }, 1000],
              },
            },
          },
          {
            $group: {
              _id: null,
              avgDuration: { $avg: '$duration' },
            },
          },
        ],
      },
    },
  ]);

  return {
    total: stats.total[0]?.count || 0,
    completed: stats.completed[0]?.count || 0,
    failed: stats.failed[0]?.count || 0,
    running: stats.running[0]?.count || 0,
    averageDuration: Math.round(stats.averageDuration[0]?.avgDuration || 0),
  };
};

const SyncHistory = mongoose.model('SyncHistory', syncHistorySchema);

module.exports = SyncHistory;
