const auditSyncRepository = require('../repositories/auditSync.repository');
const { Validator } = require('../../shared/utils');
const { NotFoundError, ValidationError } = require('../../shared/errors');
const { Logger } = require('../../shared/utils');

class AuditSyncService {
  async createAuditSync(auditSyncData) {
    // Validate required fields
    if (!auditSyncData.auditId) {
      throw new ValidationError('Audit ID is required');
    }
    if (!auditSyncData.companyName) {
      throw new ValidationError('Company name is required');
    }
    if (!auditSyncData.customerId) {
      throw new ValidationError('Customer ID is required');
    }
    if (!auditSyncData.biginContactId) {
      throw new ValidationError('Bigin contact ID is required');
    }
    if (!auditSyncData.reportFormat) {
      throw new ValidationError('Report format is required');
    }

    const auditSync = await auditSyncRepository.create(auditSyncData);
    Logger.info('Audit sync record created', { auditId: auditSync.auditId });
    return auditSync;
  }

  async getAuditSyncById(id) {
    return await auditSyncRepository.findById(id);
  }

  async getAuditSyncByAuditId(auditId) {
    const auditSync = await auditSyncRepository.findByAuditId(auditId);
    if (!auditSync) {
      Logger.warn('Audit sync record not found', { auditId });
      return null;
    }
    return auditSync;
  }

  async getAuditSyncHistory(filters = {}, options = {}) {
    return await auditSyncRepository.findAll(filters, options);
  }

  async updateAuditSync(id, updateData) {
    return await auditSyncRepository.update(id, updateData);
  }

  async upsertAuditSync(auditId, auditSyncData) {
    return await auditSyncRepository.upsert(auditId, auditSyncData);
  }

  async deleteAuditSync(id) {
    return await auditSyncRepository.delete(id);
  }

  async markAsSynced(auditId, updateData) {
    const auditSync = await auditSyncRepository.findByAuditId(auditId);
    if (!auditSync) {
      throw new NotFoundError('AuditSync', auditId);
    }

    return await auditSync.markAsSynced(updateData.biginAttachmentId);
  }

  async markAsFailed(auditId, errorMessage) {
    const auditSync = await auditSyncRepository.findByAuditId(auditId);
    if (!auditSync) {
      throw new NotFoundError('AuditSync', auditId);
    }

    return await auditSync.markAsFailed(errorMessage);
  }

  async getStats() {
    const stats = await auditSyncRepository.getStats();
    Logger.info('Audit sync stats retrieved', stats);
    return stats;
  }

  async getRecentSyncs(limit = 10) {
    return await auditSyncRepository.getRecentSyncs(limit);
  }

  async findPendingRetries(maxRetries = 3) {
    return await auditSyncRepository.findPendingRetries(maxRetries);
  }

  /**
   * Retry failed syncs that haven't exceeded max retry count
   */
  async retryFailedSyncs() {
    const pendingRetries = await this.findPendingRetries();
    Logger.info('Found pending retries', { count: pendingRetries.length });

    const results = {
      retried: 0,
      succeeded: 0,
      failed: 0,
      errors: [],
    };

    for (const auditSync of pendingRetries) {
      try {
        await auditSync.resetRetry();
        results.retried++;
        Logger.info('Audit sync reset for retry', { auditId: auditSync.auditId });
      } catch (error) {
        results.failed++;
        results.errors.push({
          auditId: auditSync.auditId,
          error: error.message,
        });
        Logger.error('Failed to reset audit sync for retry', {
          auditId: auditSync.auditId,
          error: error.message,
        });
      }
    }

    return results;
  }

  /**
   * Clean up old sync records (older than specified days)
   */
  async cleanupOldRecords(daysOld = 90) {
    const cutoffDate = new Date(Date.now() - daysOld * 24 * 60 * 60 * 1000);

    try {
      const AuditSync = require('../entities/AuditSync.entity');
      const result = await AuditSync.deleteMany({
        syncedAt: { $lt: cutoffDate },
        status: 'synced', // Only delete successfully synced records
      });

      Logger.info('Old audit sync records cleaned up', {
        daysOld,
        deletedCount: result.deletedCount,
      });

      return {
        deletedCount: result.deletedCount,
        cutoffDate,
      };
    } catch (error) {
      Logger.error('Failed to cleanup old audit sync records', { error: error.message });
      throw error;
    }
  }
}

module.exports = new AuditSyncService();
