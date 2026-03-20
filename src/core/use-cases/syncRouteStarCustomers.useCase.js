const RouteStarScraperService = require('../../infrastructure/scraper/routeStarScraper.service');
const customerService = require('../services/customer.service');
const syncHistoryService = require('../services/syncHistory.service');
const { SYNC_TYPE } = require('../../shared/constants');
const { Logger } = require('../../shared/utils');

class SyncRouteStarCustomersUseCase {
  async execute() {
    let syncRecord = null;

    try {
      syncRecord = await syncHistoryService.createSyncRecord(SYNC_TYPE.ROUTESTAR_FETCH);
      await syncHistoryService.markSyncAsRunning(syncRecord.id);

      Logger.info('Starting RouteStar customer sync', { syncId: syncRecord.id });

      const scraper = new RouteStarScraperService();

      const customers = await scraper.scrapeAllCustomers((progress) => {
        Logger.info('Scraping progress', {
          page: `${progress.currentPage}/${progress.totalPages}`,
          customersScraped: progress.customersScraped,
        });
      });

      Logger.info(`Scraped ${customers.length} customers, saving to database`);

      const results = await customerService.bulkUpsertCustomers(customers);

      const syncResults = {
        totalRecords: customers.length,
        successCount: results.created + results.updated,
        failureCount: results.failed,
        metadata: {
          created: results.created,
          updated: results.updated,
          errors: results.errors,
        },
      };

      await syncHistoryService.markSyncAsCompleted(syncRecord.id, syncResults);

      Logger.info('RouteStar sync completed successfully', {
        syncId: syncRecord.id,
        ...syncResults,
      });

      return {
        success: true,
        syncId: syncRecord.id,
        ...syncResults,
      };
    } catch (error) {
      Logger.error('RouteStar sync failed', {
        syncId: syncRecord?.id,
        error: error.message,
      });

      if (syncRecord) {
        await syncHistoryService.markSyncAsFailed(syncRecord.id, error);
      }

      throw error;
    }
  }
}

module.exports = new SyncRouteStarCustomersUseCase();
