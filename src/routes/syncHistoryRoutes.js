const express = require('express');
const router = express.Router();
const SyncHistory = require('../models/SyncHistory');

router.get('/', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 50;
    const syncType = req.query.syncType;

    const query = {};
    if (syncType) {
      query.syncType = syncType;
    }

    const history = await SyncHistory.find(query)
      .sort({ startedAt: -1 })
      .limit(limit);

    res.json({
      success: true,
      data: history,
      total: history.length,
    });
  } catch (error) {
    console.error('Error fetching sync history:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch sync history',
      error: error.message,
    });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const syncRecord = await SyncHistory.findById(req.params.id);

    if (!syncRecord) {
      return res.status(404).json({
        success: false,
        message: 'Sync record not found',
      });
    }

    res.json({
      success: true,
      data: syncRecord,
    });
  } catch (error) {
    console.error('Error fetching sync record:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch sync record',
      error: error.message,
    });
  }
});

module.exports = router;
