const mongoose = require('mongoose');

const customerSchema = new mongoose.Schema({
  routestarId: {
    type: String,
    unique: true,
    sparse: true,
  },
  customerName: {
    type: String,
    required: true,
    trim: true,
  },
  address: {
    type: String,
    trim: true,
  },
  city: {
    type: String,
    trim: true,
  },
  state: {
    type: String,
    trim: true,
  },
  zip: {
    type: String,
    trim: true,
  },
  phone: {
    type: String,
    trim: true,
  },
  email: {
    type: String,
    trim: true,
    lowercase: true,
  },
  company: {
    type: String,
    trim: true,
  },
  active: {
    type: Boolean,
    default: true,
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
  },
  goAuditsCompanyId: {
    type: String,
    sparse: true,
  },
  lastSyncedAt: {
    type: Date,
  },
  syncError: {
    type: String,
  },
}, {
  timestamps: true,
});

customerSchema.index({ customerName: 1 });
customerSchema.index({ company: 1 });
customerSchema.index({ syncedToGoAudits: 1 });

module.exports = mongoose.model('Customer', customerSchema);
