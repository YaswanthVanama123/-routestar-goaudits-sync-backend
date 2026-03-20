const SyncHistory = require('../entities/SyncHistory.entity');
const { NotFoundError, DatabaseError } = require('../../shared/errors');
const { Logger } = require('../../shared/utils');
const { SYNC_TYPE, SYNC_STATUS } = require('../../shared/constants');

class SyncHistoryRepository {
  async create(syncData) {
    try {
      const syncHistory = new SyncHistory(syncData);
      await syncHistory.save();
      Logger.info('Sync history created', { syncId: syncHistory._id, syncType: syncData.syncType });
      return syncHistory;
    } catch (error) {
      Logger.error('Error creating sync history', { error: error.message });
      throw new DatabaseError('Failed to create sync history', error);
    }
  }

  async findById(id) {
    try {
      const syncHistory = await SyncHistory.findById(id);
      if (!syncHistory) {
        throw new NotFoundError('SyncHistory', id);
      }
      return syncHistory;
    } catch (error) {
      if (error instanceof NotFoundError) throw error;
      Logger.error('Error finding sync history by ID', { id, error: error.message });
      throw new DatabaseError('Failed to find sync history', error);
    }
  }

  async findAll(filters = {}, options = {}) {
    try {
      const query = this.buildQuery(filters);
      const { page = 1, limit = 50, sort = { startedAt: -1 } } = options;

      const skip = (page - 1) * limit;

      const [syncHistories, total] = await Promise.all([
        SyncHistory.find(query).sort(sort).skip(skip).limit(limit).lean(),
        SyncHistory.countDocuments(query),
      ]);

      return {
        syncHistories,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      };
    } catch (error) {
      Logger.error('Error finding sync histories', { filters, error: error.message });
      throw new DatabaseError('Failed to find sync histories', error);
    }
  }

  async findRecent(limit = 10) {
    try {
      return await SyncHistory.findRecent(limit);
    } catch (error) {
      Logger.error('Error finding recent sync histories', { error: error.message });
      throw new DatabaseError('Failed to find recent sync histories', error);
    }
  }

  async findByType(syncType) {
    try {
      if (!Object.values(SYNC_TYPE).includes(syncType)) {
        throw new Error(`Invalid sync type: ${syncType}`);
      }
      return await SyncHistory.findByType(syncType);
    } catch (error) {
      Logger.error('Error finding sync histories by type', { syncType, error: error.message });
      throw new DatabaseError('Failed to find sync histories by type', error);
    }
  }

  async getLastSync(syncType) {
    try {
      return await SyncHistory.getLastSync(syncType);
    } catch (error) {
      Logger.error('Error getting last sync', { syncType, error: error.message });
      throw new DatabaseError('Failed to get last sync', error);
    }
  }

  async update(id, updateData) {
    try {
      const syncHistory = await SyncHistory.findByIdAndUpdate(
        id,
        { $set: updateData },
        { new: true, runValidators: true }
      );

      if (!syncHistory) {
        throw new NotFoundError('SyncHistory', id);
      }

      Logger.info('Sync history updated', { syncId: id });
      return syncHistory;
    } catch (error) {
      if (error instanceof NotFoundError) throw error;
      Logger.error('Error updating sync history', { id, error: error.message });
      throw new DatabaseError('Failed to update sync history', error);
    }
  }

  async getStats() {
    try {
      return await SyncHistory.getStats();
    } catch (error) {
      Logger.error('Error getting sync history stats', { error: error.message });
      throw new DatabaseError('Failed to get stats', error);
    }
  }

  buildQuery(filters) {
    const query = {};

    if (filters.syncType) {
      query.syncType = filters.syncType;
    }

    if (filters.status) {
      query.status = filters.status;
    }

    if (filters.startDate) {
      query.startedAt = { $gte: new Date(filters.startDate) };
    }

    if (filters.endDate) {
      query.startedAt = {
        ...query.startedAt,
        $lte: new Date(filters.endDate),
      };
    }

    return query;
  }
}

module.exports = new SyncHistoryRepository();
