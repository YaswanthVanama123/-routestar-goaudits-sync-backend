const express = require('express');
const customerRoutes = require('./customer.routes');
const syncHistoryRoutes = require('./syncHistory.routes');
const syncRoutes = require('./sync.routes');
const goAuditsRoutes = require('./goAudits.routes');
const biginRoutes = require('./bigin.routes');

const router = express.Router();

router.use('/customers', customerRoutes);
router.use('/sync-history', syncHistoryRoutes);
router.use('/sync', syncRoutes);
router.use('/goaudits', goAuditsRoutes);
router.use('/bigin', biginRoutes);

router.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'API is healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

module.exports = router;
