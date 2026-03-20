const mongoose = require('mongoose');

const syncHistorySchema = new mongoose.Schema({
  syncType: {
    type: String,
    enum: ['routestar-fetch', 'goaudits-sync', 'full-sync'],
    required: true,
  },
  status: {
    type: String,
    enum: ['pending', 'running', 'completed', 'failed'],
    default: 'pending',
  },
  startedAt: {
    type: Date,
    default: Date.now,
  },
  completedAt: {
    type: Date,
  },
  totalRecords: {
    type: Number,
    default: 0,
  },
  successCount: {
    type: Number,
    default: 0,
  },
  failureCount: {
    type: Number,
    default: 0,
  },
  errors: [{
    record: String,
    error: String,
    timestamp: Date,
  }],
  metadata: {
    type: mongoose.Schema.Types.Mixed,
  },
}, {
  timestamps: true,
});

syncHistorySchema.index({ syncType: 1, status: 1 });
syncHistorySchema.index({ startedAt: -1 });

module.exports = mongoose.model('SyncHistory', syncHistorySchema);
