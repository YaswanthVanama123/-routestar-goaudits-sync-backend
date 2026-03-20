const cron = require('node-cron');
const syncAuditsToBiginUseCase = require('../core/use-cases/syncAuditsToBigin.useCase');
const { Logger } = require('../shared/utils');

class SyncCompletedAuditsJob {
  constructor() {
    this.isRunning = false;
    this.cronExpression = process.env.BIGIN_SYNC_CRON || '*/30 * * * *'; // Every 30 minutes
    this.enabled = process.env.BIGIN_SYNC_ENABLED === 'true';
  }

  /**
   * Start the scheduled job
   */
  start() {
    if (!this.enabled) {
      Logger.info('Bigin audit sync job is disabled (BIGIN_SYNC_ENABLED=false)');
      return;
    }

    Logger.info('Starting Bigin audit sync job', {
      schedule: this.cronExpression,
      enabled: this.enabled,
    });

    cron.schedule(this.cronExpression, async () => {
      if (this.isRunning) {
        Logger.warn('Previous Bigin audit sync still running, skipping this cycle');
        return;
      }

      try {
        this.isRunning = true;
        Logger.info('Triggered scheduled Bigin audit sync');

        const result = await syncAuditsToBiginUseCase.execute();

        Logger.info('Scheduled Bigin audit sync completed', {
          syncId: result.syncId,
          synced: result.synced,
          skipped: result.skipped,
          failed: result.failed,
        });
      } catch (error) {
        Logger.error('Scheduled Bigin audit sync failed', {
          error: error.message,
          stack: error.stack,
        });
      } finally {
        this.isRunning = false;
      }
    });

    Logger.info('Bigin audit sync job scheduled successfully');
  }

  /**
   * Run sync manually (triggered via API endpoint)
   */
  async runManually() {
    if (this.isRunning) {
      throw new Error('Sync already in progress. Please wait for it to complete.');
    }

    try {
      this.isRunning = true;
      Logger.info('Manual Bigin audit sync triggered');

      const result = await syncAuditsToBiginUseCase.execute();

      Logger.info('Manual Bigin audit sync completed', {
        syncId: result.syncId,
        synced: result.synced,
        skipped: result.skipped,
        failed: result.failed,
      });

      return result;
    } finally {
      this.isRunning = false;
    }
  }

  /**
   * Check if sync is currently running
   */
  isActive() {
    return this.isRunning;
  }

  /**
   * Get job status
   */
  getStatus() {
    return {
      enabled: this.enabled,
      isRunning: this.isRunning,
      cronExpression: this.cronExpression,
    };
  }
}

module.exports = new SyncCompletedAuditsJob();
