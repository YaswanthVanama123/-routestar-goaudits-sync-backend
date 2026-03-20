const mongoose = require('mongoose');

const auditSyncSchema = new mongoose.Schema(
  {
    auditId: {
      type: String,
      required: [true, 'Audit ID is required'],
      unique: true,
      index: true,
      trim: true,
    },
    companyName: {
      type: String,
      required: [true, 'Company name is required'],
      trim: true,
      index: true,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: [true, 'Customer ID is required'],
      index: true,
    },
    biginContactId: {
      type: String,
      required: [true, 'Bigin contact ID is required'],
      trim: true,
      index: true,
    },
    auditCompletedAt: {
      type: Date,
      required: [true, 'Audit completion date is required'],
    },
    syncedAt: {
      type: Date,
      default: Date.now,
    },
    status: {
      type: String,
      enum: ['pending', 'synced', 'failed'],
      default: 'pending',
      index: true,
    },
    reportFormat: {
      type: String,
      enum: ['pdf', 'csv'],
      required: [true, 'Report format is required'],
    },
    fileName: {
      type: String,
      trim: true,
    },
    fileSize: {
      type: Number, // in bytes
    },
    biginAttachmentId: {
      type: String,
      trim: true,
    },
    errorMessage: {
      type: String,
    },
    retryCount: {
      type: Number,
      default: 0,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Compound indexes for efficient queries
auditSyncSchema.index({ status: 1, syncedAt: -1 });
auditSyncSchema.index({ companyName: 1, auditCompletedAt: -1 });
auditSyncSchema.index({ customerId: 1, syncedAt: -1 });
auditSyncSchema.index({ status: 1, retryCount: 1 });
auditSyncSchema.index({ createdAt: -1 });

// Virtual for display purposes
auditSyncSchema.virtual('fileSizeMB').get(function() {
  return this.fileSize ? (this.fileSize / (1024 * 1024)).toFixed(2) : 0;
});

// Instance methods
auditSyncSchema.methods.markAsSynced = function(attachmentId) {
  this.status = 'synced';
  this.syncedAt = new Date();
  this.biginAttachmentId = attachmentId;
  this.errorMessage = null;
  return this.save();
};

auditSyncSchema.methods.markAsFailed = function(errorMessage) {
  this.status = 'failed';
  this.errorMessage = errorMessage;
  this.retryCount += 1;
  return this.save();
};

auditSyncSchema.methods.resetRetry = function() {
  this.status = 'pending';
  this.retryCount = 0;
  this.errorMessage = null;
  return this.save();
};

// Static methods
auditSyncSchema.statics.findByAuditId = function(auditId) {
  return this.findOne({ auditId });
};

auditSyncSchema.statics.findPendingRetries = function(maxRetries = 3) {
  return this.find({
    status: 'failed',
    retryCount: { $lt: maxRetries },
  }).sort({ retryCount: 1, updatedAt: 1 });
};

auditSyncSchema.statics.getStats = async function() {
  const [stats] = await this.aggregate([
    {
      $facet: {
        total: [{ $count: 'count' }],
        synced: [{ $match: { status: 'synced' } }, { $count: 'count' }],
        failed: [{ $match: { status: 'failed' } }, { $count: 'count' }],
        pending: [{ $match: { status: 'pending' } }, { $count: 'count' }],
        last7Days: [
          {
            $match: {
              syncedAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
            },
          },
          { $count: 'count' },
        ],
        last30Days: [
          {
            $match: {
              syncedAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
            },
          },
          { $count: 'count' },
        ],
        totalFileSize: [
          {
            $match: { status: 'synced' },
          },
          {
            $group: {
              _id: null,
              totalBytes: { $sum: '$fileSize' },
            },
          },
        ],
      },
    },
  ]);

  return {
    total: stats.total[0]?.count || 0,
    synced: stats.synced[0]?.count || 0,
    failed: stats.failed[0]?.count || 0,
    pending: stats.pending[0]?.count || 0,
    last7Days: stats.last7Days[0]?.count || 0,
    last30Days: stats.last30Days[0]?.count || 0,
    totalFileSize: stats.totalFileSize[0]?.totalBytes || 0,
    totalFileSizeMB: stats.totalFileSize[0]?.totalBytes
      ? (stats.totalFileSize[0].totalBytes / (1024 * 1024)).toFixed(2)
      : '0.00',
  };
};

auditSyncSchema.statics.getRecentSyncs = function(limit = 10) {
  return this.find()
    .sort({ syncedAt: -1 })
    .limit(limit)
    .populate('customerId', 'customerName company');
};

// Pre-save middleware
auditSyncSchema.pre('save', function(next) {
  if (this.isModified('companyName')) {
    this.companyName = this.companyName.trim();
  }
  next();
});

const AuditSync = mongoose.model('AuditSync', auditSyncSchema);

module.exports = AuditSync;
