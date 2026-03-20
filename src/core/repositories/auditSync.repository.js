const AuditSync = require('../entities/AuditSync.entity');
const { NotFoundError, DatabaseError } = require('../../shared/errors');
const { Logger } = require('../../shared/utils');

class AuditSyncRepository {
  async create(auditSyncData) {
    try {
      const auditSync = new AuditSync(auditSyncData);
      await auditSync.save();
      Logger.info('AuditSync record created', { auditId: auditSync.auditId });
      return auditSync;
    } catch (error) {
      Logger.error('Error creating audit sync record', { error: error.message });
      throw new DatabaseError('Failed to create audit sync record', error);
    }
  }

  async findById(id) {
    try {
      const auditSync = await AuditSync.findById(id).populate('customerId', 'customerName company');
      if (!auditSync) {
        throw new NotFoundError('AuditSync', id);
      }
      return auditSync;
    } catch (error) {
      if (error instanceof NotFoundError) throw error;
      Logger.error('Error finding audit sync by ID', { id, error: error.message });
      throw new DatabaseError('Failed to find audit sync record', error);
    }
  }

  async findByAuditId(auditId) {
    try {
      return await AuditSync.findByAuditId(auditId);
    } catch (error) {
      Logger.error('Error finding audit sync by audit ID', { auditId, error: error.message });
      throw new DatabaseError('Failed to find audit sync record', error);
    }
  }

  async findAll(filters = {}, options = {}) {
    try {
      const query = this.buildQuery(filters);
      const { page = 1, limit = 50, sort = { syncedAt: -1 } } = options;

      const skip = (page - 1) * limit;

      const [records, total] = await Promise.all([
        AuditSync.find(query)
          .sort(sort)
          .skip(skip)
          .limit(limit)
          .populate('customerId', 'customerName company')
          .lean(),
        AuditSync.countDocuments(query),
      ]);

      return {
        records,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      };
    } catch (error) {
      Logger.error('Error finding audit sync records', { filters, error: error.message });
      throw new DatabaseError('Failed to find audit sync records', error);
    }
  }

  async update(id, updateData) {
    try {
      const auditSync = await AuditSync.findByIdAndUpdate(
        id,
        { $set: updateData },
        { new: true, runValidators: true }
      );

      if (!auditSync) {
        throw new NotFoundError('AuditSync', id);
      }

      Logger.info('AuditSync record updated', { id });
      return auditSync;
    } catch (error) {
      if (error instanceof NotFoundError) throw error;
      Logger.error('Error updating audit sync record', { id, error: error.message });
      throw new DatabaseError('Failed to update audit sync record', error);
    }
  }

  async upsert(auditId, auditSyncData) {
    try {
      const auditSync = await AuditSync.findOneAndUpdate(
        { auditId },
        { $set: auditSyncData },
        { new: true, upsert: true, runValidators: true }
      );

      Logger.info('AuditSync record upserted', { auditId });
      return auditSync;
    } catch (error) {
      Logger.error('Error upserting audit sync record', { auditId, error: error.message });
      throw new DatabaseError('Failed to upsert audit sync record', error);
    }
  }

  async delete(id) {
    try {
      const auditSync = await AuditSync.findByIdAndDelete(id);
      if (!auditSync) {
        throw new NotFoundError('AuditSync', id);
      }
      Logger.info('AuditSync record deleted', { id });
      return auditSync;
    } catch (error) {
      if (error instanceof NotFoundError) throw error;
      Logger.error('Error deleting audit sync record', { id, error: error.message });
      throw new DatabaseError('Failed to delete audit sync record', error);
    }
  }

  async getStats() {
    try {
      return await AuditSync.getStats();
    } catch (error) {
      Logger.error('Error getting audit sync stats', { error: error.message });
      throw new DatabaseError('Failed to get stats', error);
    }
  }

  async findPendingRetries(maxRetries = 3) {
    try {
      return await AuditSync.findPendingRetries(maxRetries);
    } catch (error) {
      Logger.error('Error finding pending retries', { error: error.message });
      throw new DatabaseError('Failed to find pending retries', error);
    }
  }

  async getRecentSyncs(limit = 10) {
    try {
      return await AuditSync.getRecentSyncs(limit);
    } catch (error) {
      Logger.error('Error getting recent syncs', { error: error.message });
      throw new DatabaseError('Failed to get recent syncs', error);
    }
  }

  buildQuery(filters) {
    const query = {};

    if (filters.status) {
      query.status = filters.status;
    }

    if (filters.companyName) {
      query.companyName = new RegExp(filters.companyName, 'i');
    }

    if (filters.customerId) {
      query.customerId = filters.customerId;
    }

    if (filters.biginContactId) {
      query.biginContactId = filters.biginContactId;
    }

    if (filters.reportFormat) {
      query.reportFormat = filters.reportFormat;
    }

    if (filters.auditCompletedAfter) {
      query.auditCompletedAt = { $gte: new Date(filters.auditCompletedAfter) };
    }

    if (filters.syncedAfter) {
      query.syncedAt = { $gte: new Date(filters.syncedAfter) };
    }

    return query;
  }
}

module.exports = new AuditSyncRepository();
