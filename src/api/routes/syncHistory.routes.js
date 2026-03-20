const express = require('express');
const router = express.Router();
const syncHistoryController = require('../controllers/syncHistory.controller');
const { validatePagination } = require('../middlewares');

router.get('/', validatePagination, syncHistoryController.getAllSyncs);

router.get('/recent', syncHistoryController.getRecentSyncs);

router.get('/stats', syncHistoryController.getStats);

router.get('/dashboard', syncHistoryController.getDashboardStats);

router.get('/type/:type', syncHistoryController.getSyncsByType);

router.get('/last/:type', syncHistoryController.getLastSync);

router.get('/:id', syncHistoryController.getSyncById);

module.exports = router;
