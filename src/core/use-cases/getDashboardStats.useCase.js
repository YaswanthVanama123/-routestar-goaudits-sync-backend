const customerService = require('../services/customer.service');
const syncHistoryService = require('../services/syncHistory.service');
const { Logger } = require('../../shared/utils');

class GetDashboardStatsUseCase {
  async execute() {
    try {
      Logger.info('Fetching dashboard statistics');

      const [customerStats, syncStats, recentSyncs, lastSync] = await Promise.all([
        customerService.getStats(),
        syncHistoryService.getStats(),
        syncHistoryService.getRecentSyncs(5),
        syncHistoryService.getLastSync('routestar-fetch'),
      ]);

      return {
        customers: customerStats,
        syncs: syncStats,
        recentSyncs: recentSyncs.map(sync => sync.toSummary()),
        lastSync: lastSync ? lastSync.toSummary() : null,
      };
    } catch (error) {
      Logger.error('Failed to fetch dashboard stats', { error: error.message });
      throw error;
    }
  }
}

module.exports = new GetDashboardStatsUseCase();
