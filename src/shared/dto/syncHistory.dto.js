class SyncHistoryDTO {
  constructor(syncHistory) {
    this.id = syncHistory._id?.toString();
    this.syncType = syncHistory.syncType;
    this.status = syncHistory.status;
    this.startedAt = syncHistory.startedAt;
    this.completedAt = syncHistory.completedAt;
    this.duration = this.calculateDuration(syncHistory.startedAt, syncHistory.completedAt);
    this.totalRecords = syncHistory.totalRecords;
    this.successCount = syncHistory.successCount;
    this.failureCount = syncHistory.failureCount;
    this.successRate = this.calculateSuccessRate(syncHistory.successCount, syncHistory.totalRecords);
    this.errors = syncHistory.errors;
    this.metadata = syncHistory.metadata;
    this.createdAt = syncHistory.createdAt;
    this.updatedAt = syncHistory.updatedAt;
  }

  calculateDuration(start, end) {
    if (!start || !end) return null;
    const duration = new Date(end) - new Date(start);
    return Math.round(duration / 1000);
  }

  calculateSuccessRate(success, total) {
    if (!total || total === 0) return 0;
    return Math.round((success / total) * 100);
  }

  static fromModel(syncHistory) {
    return new SyncHistoryDTO(syncHistory);
  }

  static fromModelArray(syncHistories) {
    return syncHistories.map(sh => new SyncHistoryDTO(sh));
  }

  toSummary() {
    return {
      id: this.id,
      syncType: this.syncType,
      status: this.status,
      startedAt: this.startedAt,
      completedAt: this.completedAt,
      duration: this.duration,
      successCount: this.successCount,
      failureCount: this.failureCount,
      successRate: this.successRate,
    };
  }
}

module.exports = { SyncHistoryDTO };
