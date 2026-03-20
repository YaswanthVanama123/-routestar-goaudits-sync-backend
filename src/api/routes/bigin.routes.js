const express = require('express');
const router = express.Router();
const biginController = require('../controllers/bigin.controller');

// Connection testing
router.get('/test-connection', biginController.testConnection);

// Job status
router.get('/job-status', biginController.getJobStatus);

// Sync operations
router.post('/sync-audits', biginController.syncCompletedAudits);
router.post('/sync-audit/:auditId', biginController.syncSingleAudit);
router.post('/retry-failed', biginController.retryFailedSyncs);

// Sync history and stats
router.get('/sync-history', biginController.getAuditSyncHistory);
router.get('/sync-stats', biginController.getSyncStats);
router.get('/sync-history/:auditId', biginController.getAuditSyncById);

// ==================== CONTACTS ====================
router.get('/contacts', biginController.listAllContacts);
router.get('/contacts/search-all', biginController.searchContacts);
router.get('/contacts/search', biginController.searchContact); // Original search by company name
router.get('/contacts/:contactId', biginController.getContact);
router.get('/contacts/:contactId/attachments', biginController.getContactAttachments);
router.get('/contacts/:contactId/related/:module', biginController.getContactRelatedRecords);

// ==================== COMPANIES ====================
router.get('/companies', biginController.listAllCompanies);
router.get('/companies/search', biginController.searchCompanies);
router.get('/companies/:companyId', biginController.getCompanyById);

// ==================== PRODUCTS ====================
router.get('/products', biginController.listAllProducts);
router.get('/products/search', biginController.searchProducts);
router.get('/products/:productId', biginController.getProductById);

// ==================== PIPELINES ====================
router.get('/pipelines', biginController.listAllPipelines);
router.get('/pipelines/:pipelineId', biginController.getPipelineById);

// ==================== DEALS ====================
router.get('/deals', biginController.listAllDeals);
router.get('/deals/search', biginController.searchDeals);
router.get('/deals/:dealId', biginController.getDealById);

// ==================== NOTES ====================
router.get('/notes/:moduleName/:recordId', biginController.getNotes);
router.get('/notes/:noteId', biginController.getNoteById);

// ==================== TASKS ====================
router.get('/tasks', biginController.listAllTasks);
router.get('/tasks/:taskId', biginController.getTaskById);

// ==================== EVENTS ====================
router.get('/events', biginController.listAllEvents);
router.get('/events/:eventId', biginController.getEventById);

// ==================== CALLS ====================
router.get('/calls', biginController.listAllCalls);
router.get('/calls/:callId', biginController.getCallById);

// ==================== USERS ====================
router.get('/users', biginController.listAllUsers);
router.get('/users/:userId', biginController.getUserById);

// ==================== SETTINGS ====================
router.get('/org', biginController.getOrgDetails);
router.get('/modules', biginController.getModules);
router.get('/fields/:moduleName', biginController.getModuleFields);
router.get('/custom-views/:moduleName', biginController.getCustomViews);
router.get('/related-lists/:moduleName', biginController.getRelatedLists);

module.exports = router;
