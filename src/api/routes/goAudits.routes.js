const express = require('express');
const router = express.Router();
const goAuditsController = require('../controllers/goAudits.controller');

router.get('/test-auth', goAuditsController.testAuthentication);

router.get('/companies', goAuditsController.getCompanies);

router.get('/audits', goAuditsController.getAudits);

router.get('/audits/:auditId', goAuditsController.getAuditById);

router.get('/audits-summary', goAuditsController.getAuditSummary);

router.get('/checklists', goAuditsController.getChecklists);

router.get('/locations', goAuditsController.getLocations);

router.get('/users', goAuditsController.getUsers);

// TODO: Add action plans and export endpoints when needed
// router.get('/action-plans', goAuditsController.getActionPlans);
// router.get('/action-plans/details', goAuditsController.getActionPlanDetails);
// router.get('/export/audits', goAuditsController.exportAudits);
// router.get('/export/audits-summary', goAuditsController.exportAuditSummary);
// router.get('/export/users', goAuditsController.exportUsers);

// ==================== COMPANY SYNC ROUTES ====================

// Sync operations
router.post('/sync-companies', goAuditsController.syncCompaniesToGoAudits);
router.post('/sync-company/:customerId', goAuditsController.syncSingleCompany);
router.get('/sync-companies/status', goAuditsController.getCompanySyncStatus);

// Company management (Read-only via API)
router.get('/companies/all', goAuditsController.getAllGoAuditsCompanies);

module.exports = router;
