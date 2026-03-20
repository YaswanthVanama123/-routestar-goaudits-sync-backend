const mongoose = require('mongoose');
const { Validator } = require('../../shared/utils');

const customerSchema = new mongoose.Schema(
  {
    routestarId: {
      type: String,
      unique: true,
      sparse: true,
      index: true,
      trim: true,
    },
    customerName: {
      type: String,
      required: [true, 'Customer name is required'],
      trim: true,
      index: true,
    },
    address: {
      type: String,
      trim: true,
    },
    city: {
      type: String,
      trim: true,
      index: true,
    },
    state: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: [2, 'State code must be 2 characters'],
    },
    zip: {
      type: String,
      trim: true,
    },
    phone: {
      type: String,
      trim: true,
      validate: {
        validator: function(v) {
          return !v || Validator.isPhone(v);
        },
        message: 'Invalid phone number format',
      },
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      validate: {
        validator: function(v) {
          return !v || Validator.isEmail(v);
        },
        message: 'Invalid email format',
      },
    },
    company: {
      type: String,
      trim: true,
      index: true,
    },
    active: {
      type: Boolean,
      default: true,
      index: true,
    },
    paperless: {
      type: Boolean,
      default: false,
    },
    grouping: {
      type: String,
      trim: true,
    },
    onRoute: {
      type: String,
      trim: true,
    },
    created: {
      type: Date,
    },
    syncedToGoAudits: {
      type: Boolean,
      default: false,
      index: true,
    },
    goAuditsCompanyId: {
      type: String,
      sparse: true,
      index: true,
    },
    lastSyncedAt: {
      type: Date,
    },
    syncError: {
      type: String,
    },
    // Bigin CRM Integration
    biginContactId: {
      type: String,
      sparse: true,
      index: true,
      trim: true,
    },
    lastBiginSyncAt: {
      type: Date,
      index: true,
    },
    biginSyncEnabled: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

customerSchema.virtual('fullAddress').get(function() {
  const parts = [this.address, this.city, this.state, this.zip].filter(Boolean);
  return parts.join(', ');
});

customerSchema.virtual('displayName').get(function() {
  return this.company ? `${this.customerName} (${this.company})` : this.customerName;
});

customerSchema.virtual('needsSync').get(function() {
  return !this.syncedToGoAudits && this.active;
});

customerSchema.index({ customerName: 'text', company: 'text', email: 'text' });
customerSchema.index({ syncedToGoAudits: 1, active: 1 });
customerSchema.index({ createdAt: -1 });

customerSchema.methods.markAsSynced = function(goAuditsCompanyId) {
  this.syncedToGoAudits = true;
  this.goAuditsCompanyId = goAuditsCompanyId;
  this.lastSyncedAt = new Date();
  this.syncError = null;
  return this.save();
};

customerSchema.methods.markSyncError = function(errorMessage) {
  this.syncedToGoAudits = false;
  this.syncError = errorMessage;
  return this.save();
};

customerSchema.statics.findByRoutestarId = function(routestarId) {
  return this.findOne({ routestarId });
};

customerSchema.statics.findPendingSync = function() {
  return this.find({ syncedToGoAudits: false, active: true });
};

customerSchema.statics.getStats = async function() {
  const [stats] = await this.aggregate([
    {
      $facet: {
        total: [{ $count: 'count' }],
        active: [{ $match: { active: true } }, { $count: 'count' }],
        synced: [{ $match: { syncedToGoAudits: true } }, { $count: 'count' }],
        pending: [{ $match: { syncedToGoAudits: false } }, { $count: 'count' }],
        withErrors: [{ $match: { syncError: { $ne: null } } }, { $count: 'count' }],
      },
    },
  ]);

  return {
    total: stats.total[0]?.count || 0,
    active: stats.active[0]?.count || 0,
    synced: stats.synced[0]?.count || 0,
    pending: stats.pending[0]?.count || 0,
    withErrors: stats.withErrors[0]?.count || 0,
  };
};

customerSchema.pre('save', function(next) {
  if (this.isModified('email') && this.email) {
    this.email = this.email.toLowerCase();
  }
  if (this.isModified('state') && this.state) {
    this.state = this.state.toUpperCase();
  }
  next();
});

const Customer = mongoose.model('Customer', customerSchema);

module.exports = Customer;
