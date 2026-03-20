const biginAPIService = require('../../infrastructure/external-services/biginAPI.service');
const goAuditsAPIService = require('../../infrastructure/external-services/goAuditsAPI.service');
const auditSyncService = require('../services/auditSync.service');
const syncHistoryService = require('../services/syncHistory.service');
const Customer = require('../entities/Customer.entity');
const AuditSync = require('../entities/AuditSync.entity');
const { SYNC_TYPE } = require('../../shared/constants');
const { Logger } = require('../../shared/utils');

class SyncAuditsToBiginUseCase {
  async execute(options = {}) {
    let syncRecord = null;

    try {
      // 1. Create sync history record
      syncRecord = await syncHistoryService.createSyncRecord(SYNC_TYPE.BIGIN_AUDIT_SYNC);
      await syncHistoryService.markSyncAsRunning(syncRecord.id);

      Logger.info('Starting Bigin audit sync', { syncId: syncRecord.id });

      // 2. Get last sync timestamp
      const lastSyncRecord = await AuditSync.findOne({ status: 'synced' })
        .sort({ auditCompletedAt: -1 });
      const lastSyncDate = lastSyncRecord?.auditCompletedAt ||
        new Date(Date.now() - 30 * 24 * 60 * 60 * 1000); // Default: 30 days ago

      Logger.info('Fetching completed audits since last sync', {
        lastSyncDate: lastSyncDate.toISOString()
      });

      // 3. Fetch completed audits from GoAudits API
      const allAudits = await goAuditsAPIService.getAuditDetails({
        status: 'Completed',
      });

      // Filter audits completed after last sync
      const completedAudits = allAudits.filter(audit => {
        const completedAt = new Date(audit.completedAt || audit.completed_at);
        return completedAt > lastSyncDate;
      });

      if (!completedAudits || completedAudits.length === 0) {
        Logger.info('No new completed audits to sync');
        await syncHistoryService.markSyncAsCompleted(syncRecord.id, {
          totalRecords: 0,
          successCount: 0,
          failureCount: 0,
          metadata: {
            message: 'No new completed audits',
            lastSyncDate: lastSyncDate.toISOString(),
          },
        });

        return {
          success: true,
          syncId: syncRecord.id,
          synced: 0,
          skipped: 0,
          failed: 0
        };
      }

      Logger.info(`Found ${completedAudits.length} completed audits to process`);

      const results = {
        synced: 0,
        skipped: 0,
        failed: 0,
        errors: [],
      };

      // 4. Process each audit
      for (let i = 0; i < completedAudits.length; i++) {
        const audit = completedAudits[i];

        try {
          Logger.info(`Processing audit ${i + 1}/${completedAudits.length}`, {
            auditId: audit.id || audit.auditId
          });

          const syncResult = await this.syncSingleAudit(audit);

          if (syncResult.action === 'synced') {
            results.synced++;
          } else if (syncResult.action === 'skipped') {
            results.skipped++;
          }

          if (options.onProgress) {
            options.onProgress({
              current: i + 1,
              total: completedAudits.length,
              synced: results.synced,
              skipped: results.skipped,
              failed: results.failed,
            });
          }

          // Pause between audits to avoid overwhelming APIs
          await new Promise(resolve => setTimeout(resolve, 2000));
        } catch (error) {
          results.failed++;
          results.errors.push({
            auditId: audit.id || audit.auditId,
            companyName: audit.companyName || audit.company_name,
            error: error.message,
          });
          Logger.error('Failed to sync audit', {
            auditId: audit.id || audit.auditId,
            error: error.message
          });
        }
      }

      // 5. Mark sync as completed
      const syncResults = {
        totalRecords: completedAudits.length,
        successCount: results.synced + results.skipped,
        failureCount: results.failed,
        metadata: {
          synced: results.synced,
          skipped: results.skipped,
          failed: results.failed,
          errors: results.errors,
          lastSyncDate: lastSyncDate.toISOString(),
        },
      };

      await syncHistoryService.markSyncAsCompleted(syncRecord.id, syncResults);

      Logger.info('Bigin audit sync completed', {
        syncId: syncRecord.id,
        results
      });

      return {
        success: true,
        syncId: syncRecord.id,
        ...results,
      };
    } catch (error) {
      Logger.error('Bigin audit sync failed', {
        syncId: syncRecord?.id,
        error: error.message,
        stack: error.stack,
      });

      if (syncRecord) {
        await syncHistoryService.markSyncAsFailed(syncRecord.id, error);
      }

      throw error;
    }
  }

  async syncSingleAudit(audit) {
    const auditId = audit.id || audit.auditId;
    const companyName = audit.companyName || audit.company_name || audit.company;
    const completedAt = audit.completedAt || audit.completed_at || audit.completed_date;

    if (!auditId) {
      throw new Error('Audit ID is missing from audit data');
    }

    if (!companyName) {
      throw new Error('Company name is missing from audit data');
    }

    Logger.info('Processing audit for Bigin sync', { auditId, companyName });

    // 1. Check if already synced
    const existingSync = await AuditSync.findOne({ auditId });
    if (existingSync && existingSync.status === 'synced') {
      Logger.info('Audit already synced, skipping', { auditId });
      return {
        action: 'skipped',
        reason: 'already-synced',
        auditId,
      };
    }

    // 2. Find matching customer in MongoDB
    const customer = await Customer.findOne({
      $or: [
        { customerName: companyName },
        { company: companyName },
      ],
      biginSyncEnabled: true,
    });

    if (!customer) {
      Logger.warn('No matching customer found for audit', { auditId, companyName });
      throw new Error(`No customer found with company name: ${companyName}`);
    }

    // 3. Search for contact in Bigin
    let biginContact = await biginAPIService.searchContactByCompanyName(companyName);

    if (!biginContact) {
      Logger.warn('No matching Bigin contact found', { companyName });
      throw new Error(`No Bigin contact found for company: ${companyName}`);
    }

    // 4. Export audit report from GoAudits
    const reportFormat = process.env.BIGIN_REPORT_FORMAT || 'pdf';
    Logger.info('Exporting audit report from GoAudits', {
      auditId,
      reportFormat
    });

    const reportData = await goAuditsAPIService.exportAuditDetails(reportFormat, {
      auditId,
    });

    // Convert response to buffer
    let fileBuffer;
    if (typeof reportData === 'string') {
      fileBuffer = Buffer.from(reportData);
    } else if (Buffer.isBuffer(reportData)) {
      fileBuffer = reportData;
    } else {
      // If it's an object or array, convert to JSON string first
      fileBuffer = Buffer.from(JSON.stringify(reportData));
    }

    const completedDate = new Date(completedAt).toISOString().split('T')[0];
    const fileName = `audit_${auditId}_${completedDate}.${reportFormat}`;
    const fileType = reportFormat === 'pdf' ? 'application/pdf' : 'text/csv';

    Logger.info('Audit report exported', {
      auditId,
      fileName,
      size: fileBuffer.length
    });

    // 5. Upload to Bigin
    const uploadResult = await biginAPIService.uploadAttachment(
      biginContact.id,
      fileBuffer,
      fileName,
      fileType
    );

    // 6. Create/update audit sync record
    await AuditSync.findOneAndUpdate(
      { auditId },
      {
        auditId,
        companyName,
        customerId: customer._id,
        biginContactId: biginContact.id,
        auditCompletedAt: new Date(completedAt),
        syncedAt: new Date(),
        status: 'synced',
        reportFormat,
        fileName,
        fileSize: fileBuffer.length,
        biginAttachmentId: uploadResult.data?.[0]?.details?.id || uploadResult.id,
        metadata: {
          auditDetails: {
            id: audit.id || audit.auditId,
            name: audit.name || audit.audit_name,
            score: audit.score || audit.audit_score,
          },
          biginContactDetails: {
            id: biginContact.id,
            name: biginContact.Full_Name || biginContact.name,
          },
        },
      },
      { upsert: true, new: true }
    );

    // 7. Update customer record
    await Customer.findByIdAndUpdate(customer._id, {
      lastBiginSyncAt: new Date(),
      biginContactId: biginContact.id,
    });

    Logger.info('Audit synced successfully to Bigin', {
      auditId,
      fileName,
      biginContactId: biginContact.id,
    });

    return {
      action: 'synced',
      auditId,
      companyName,
      biginContactId: biginContact.id,
      fileName,
    };
  }

  /**
   * Sync a single audit by audit ID (for manual trigger)
   */
  async syncAuditById(auditId) {
    try {
      Logger.info('Fetching audit details for manual sync', { auditId });
      const audit = await goAuditsAPIService.getAuditDetailsById(auditId);

      if (!audit) {
        throw new Error(`Audit not found: ${auditId}`);
      }

      return await this.syncSingleAudit(audit);
    } catch (error) {
      Logger.error('Failed to sync single audit', { auditId, error: error.message });
      throw error;
    }
  }
}

module.exports = new SyncAuditsToBiginUseCase();
