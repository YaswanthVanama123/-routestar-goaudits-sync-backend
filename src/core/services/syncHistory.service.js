const syncHistoryRepository = require('../repositories/syncHistory.repository');
const { SyncHistoryDTO } = require('../../shared/dto/syncHistory.dto');
const { SYNC_TYPE, SYNC_STATUS } = require('../../shared/constants');
const { Logger } = require('../../shared/utils');

class SyncHistoryService {
  async createSyncRecord(syncType) {
    const syncData = {
      syncType,
      status: SYNC_STATUS.PENDING,
      startedAt: new Date(),
    };

    const syncHistory = await syncHistoryRepository.create(syncData);
    return SyncHistoryDTO.fromModel(syncHistory);
  }

  async getSyncById(id) {
    const syncHistory = await syncHistoryRepository.findById(id);
    return SyncHistoryDTO.fromModel(syncHistory);
  }

  async getAllSyncs(filters = {}, options = {}) {
    const { syncHistories, pagination } = await syncHistoryRepository.findAll(filters, options);
    return {
      syncHistories: SyncHistoryDTO.fromModelArray(syncHistories),
      pagination,
    };
  }

  async getRecentSyncs(limit = 10) {
    const syncHistories = await syncHistoryRepository.findRecent(limit);
    return SyncHistoryDTO.fromModelArray(syncHistories);
  }

  async getSyncsByType(syncType) {
    const syncHistories = await syncHistoryRepository.findByType(syncType);
    return SyncHistoryDTO.fromModelArray(syncHistories);
  }

  async getLastSync(syncType) {
    const syncHistory = await syncHistoryRepository.getLastSync(syncType);
    return syncHistory ? SyncHistoryDTO.fromModel(syncHistory) : null;
  }

  async markSyncAsRunning(id) {
    const syncHistory = await syncHistoryRepository.findById(id);
    await syncHistory.markAsRunning();
    Logger.info('Sync marked as running', { syncId: id });
    return SyncHistoryDTO.fromModel(syncHistory);
  }

  async markSyncAsCompleted(id, results) {
    const syncHistory = await syncHistoryRepository.findById(id);
    await syncHistory.markAsCompleted(results);
    Logger.info('Sync marked as completed', { syncId: id, results });
    return SyncHistoryDTO.fromModel(syncHistory);
  }

  async markSyncAsFailed(id, error) {
    const syncHistory = await syncHistoryRepository.findById(id);
    await syncHistory.markAsFailed(error);
    Logger.error('Sync marked as failed', { syncId: id, error: error.message });
    return SyncHistoryDTO.fromModel(syncHistory);
  }

  async addSyncError(id, record, error) {
    const syncHistory = await syncHistoryRepository.findById(id);
    await syncHistory.addError(record, error);
    return SyncHistoryDTO.fromModel(syncHistory);
  }

  async getStats() {
    return await syncHistoryRepository.getStats();
  }
}

module.exports = new SyncHistoryService();
