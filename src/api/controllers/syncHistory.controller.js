const syncHistoryService = require('../../core/services/syncHistory.service');
const getDashboardStatsUseCase = require('../../core/use-cases/getDashboardStats.useCase');
const { ApiResponse, AsyncHandler } = require('../../shared/utils');

class SyncHistoryController {
  getAllSyncs = AsyncHandler.wrap(async (req, res) => {
    const filters = {
      syncType: req.query.syncType,
      status: req.query.status,
      startDate: req.query.startDate,
      endDate: req.query.endDate,
    };

    const options = {
      page: req.query.page,
      limit: req.query.limit,
      sort: { startedAt: -1 },
    };

    const result = await syncHistoryService.getAllSyncs(filters, options);

    res.json(
      ApiResponse.paginated(result.syncHistories, result.pagination)
    );
  });

  getSyncById = AsyncHandler.wrap(async (req, res) => {
    const syncHistory = await syncHistoryService.getSyncById(req.params.id);
    res.json(ApiResponse.success(syncHistory, 'Sync history retrieved successfully'));
  });

  getRecentSyncs = AsyncHandler.wrap(async (req, res) => {
    const limit = parseInt(req.query.limit) || 10;
    const syncs = await syncHistoryService.getRecentSyncs(limit);
    res.json(ApiResponse.success(syncs, 'Recent syncs retrieved successfully'));
  });

  getSyncsByType = AsyncHandler.wrap(async (req, res) => {
    const syncs = await syncHistoryService.getSyncsByType(req.params.type);
    res.json(ApiResponse.success(syncs, 'Sync history retrieved successfully'));
  });

  getLastSync = AsyncHandler.wrap(async (req, res) => {
    const sync = await syncHistoryService.getLastSync(req.params.type);
    res.json(ApiResponse.success(sync, 'Last sync retrieved successfully'));
  });

  getStats = AsyncHandler.wrap(async (req, res) => {
    const stats = await syncHistoryService.getStats();
    res.json(ApiResponse.success(stats, 'Sync statistics retrieved successfully'));
  });

  getDashboardStats = AsyncHandler.wrap(async (req, res) => {
    const stats = await getDashboardStatsUseCase.execute();
    res.json(ApiResponse.success(stats, 'Dashboard statistics retrieved successfully'));
  });
}

module.exports = new SyncHistoryController();
