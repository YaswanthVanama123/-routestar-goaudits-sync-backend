const biginAPIService = require('../../infrastructure/external-services/biginAPI.service');
const syncAuditsToBiginUseCase = require('../../core/use-cases/syncAuditsToBigin.useCase');
const auditSyncService = require('../../core/services/auditSync.service');
const syncCompletedAuditsJob = require('../../jobs/syncCompletedAudits.job');
const { AsyncHandler, ApiResponse, Logger } = require('../../shared/utils');

class BiginController {
  /**
   * Test connection to Bigin API
   * GET /api/bigin/test-connection
   */
  testConnection = AsyncHandler.wrap(async (req, res) => {
    Logger.info('Testing Bigin API connection');
    const result = await biginAPIService.testConnection();

    res.json(
      ApiResponse.success(
        result,
        result.success ? 'Bigin connection successful' : 'Bigin connection failed'
      )
    );
  });

  /**
   * Sync all completed audits to Bigin
   * POST /api/bigin/sync-audits
   */
  syncCompletedAudits = AsyncHandler.wrap(async (req, res) => {
    Logger.info('Manual sync of completed audits triggered');

    // Check if sync is already running
    if (syncCompletedAuditsJob.isActive()) {
      return res.status(409).json(
        ApiResponse.error('Sync already in progress. Please wait for it to complete.', 409)
      );
    }

    const result = await syncCompletedAuditsJob.runManually();

    res.json(
      ApiResponse.success(
        result,
        `Sync completed: ${result.synced} synced, ${result.skipped} skipped, ${result.failed} failed`
      )
    );
  });

  /**
   * Sync a single audit by ID
   * POST /api/bigin/sync-audit/:auditId
   */
  syncSingleAudit = AsyncHandler.wrap(async (req, res) => {
    const { auditId } = req.params;

    Logger.info('Manual sync of single audit triggered', { auditId });

    const result = await syncAuditsToBiginUseCase.syncAuditById(auditId);

    res.json(
      ApiResponse.success(
        result,
        `Audit ${result.action === 'synced' ? 'synced successfully' : 'skipped (already synced)'}`
      )
    );
  });

  /**
   * Get audit sync history
   * GET /api/bigin/sync-history
   */
  getAuditSyncHistory = AsyncHandler.wrap(async (req, res) => {
    const { status, companyName, customerId, page, limit } = req.query;

    const filters = {};
    if (status) filters.status = status;
    if (companyName) filters.companyName = companyName;
    if (customerId) filters.customerId = customerId;

    const options = {
      page: parseInt(page) || 1,
      limit: parseInt(limit) || 50,
    };

    const result = await auditSyncService.getAuditSyncHistory(filters, options);

    res.json(
      ApiResponse.success(
        result,
        'Audit sync history retrieved successfully'
      )
    );
  });

  /**
   * Get audit sync statistics
   * GET /api/bigin/sync-stats
   */
  getSyncStats = AsyncHandler.wrap(async (req, res) => {
    Logger.info('Fetching audit sync statistics');
    const stats = await auditSyncService.getStats();

    res.json(
      ApiResponse.success(
        stats,
        'Sync statistics retrieved successfully'
      )
    );
  });

  /**
   * Get audit sync record by audit ID
   * GET /api/bigin/sync-history/:auditId
   */
  getAuditSyncById = AsyncHandler.wrap(async (req, res) => {
    const { auditId } = req.params;

    const auditSync = await auditSyncService.getAuditSyncByAuditId(auditId);

    if (!auditSync) {
      return res.status(404).json(
        ApiResponse.error(`Audit sync record not found for audit ID: ${auditId}`, 404)
      );
    }

    res.json(
      ApiResponse.success(
        auditSync,
        'Audit sync record retrieved successfully'
      )
    );
  });

  /**
   * Search for a contact in Bigin by company name
   * GET /api/bigin/contacts/search?companyName=xxx
   */
  searchContact = AsyncHandler.wrap(async (req, res) => {
    const { companyName } = req.query;

    if (!companyName) {
      return res.status(400).json(
        ApiResponse.error('Company name is required', 400)
      );
    }

    Logger.info('Searching Bigin contact', { companyName });
    const contact = await biginAPIService.searchContactByCompanyName(companyName);

    res.json(
      ApiResponse.success(
        contact,
        contact ? 'Contact found' : 'Contact not found'
      )
    );
  });

  /**
   * Get contact details by ID
   * GET /api/bigin/contacts/:contactId
   */
  getContact = AsyncHandler.wrap(async (req, res) => {
    const { contactId } = req.params;

    Logger.info('Fetching Bigin contact', { contactId });
    const contact = await biginAPIService.getContactById(contactId);

    res.json(
      ApiResponse.success(
        contact,
        'Contact retrieved successfully'
      )
    );
  });

  /**
   * Get sync job status
   * GET /api/bigin/job-status
   */
  getJobStatus = AsyncHandler.wrap(async (req, res) => {
    const status = syncCompletedAuditsJob.getStatus();

    res.json(
      ApiResponse.success(
        status,
        'Job status retrieved successfully'
      )
    );
  });

  /**
   * Retry failed syncs
   * POST /api/bigin/retry-failed
   */
  retryFailedSyncs = AsyncHandler.wrap(async (req, res) => {
    Logger.info('Retrying failed audit syncs');
    const result = await auditSyncService.retryFailedSyncs();

    res.json(
      ApiResponse.success(
        result,
        `Retry completed: ${result.retried} reset for retry`
      )
    );
  });

  // ==================== CONTACTS ENDPOINTS ====================

  /**
   * List all contacts
   * GET /api/bigin/contacts
   */
  listAllContacts = AsyncHandler.wrap(async (req, res) => {
    const { page, perPage, sortBy, sortOrder, fields } = req.query;
    const options = { page, perPage, sortBy, sortOrder, fields };

    const result = await biginAPIService.listAllContacts(options);
    res.json(ApiResponse.success(result, 'Contacts retrieved successfully'));
  });

  /**
   * Search contacts
   * GET /api/bigin/contacts/search-all?criteria=xxx
   */
  searchContacts = AsyncHandler.wrap(async (req, res) => {
    const { criteria, page, perPage } = req.query;

    if (!criteria) {
      return res.status(400).json(ApiResponse.error('Search criteria is required', 400));
    }

    const result = await biginAPIService.searchContacts(criteria, { page, perPage });
    res.json(ApiResponse.success(result, 'Contact search completed'));
  });

  /**
   * Get related records for a contact
   * GET /api/bigin/contacts/:contactId/related/:module
   */
  getContactRelatedRecords = AsyncHandler.wrap(async (req, res) => {
    const { contactId, module } = req.params;

    const result = await biginAPIService.getContactRelatedRecords(contactId, module);
    res.json(ApiResponse.success(result, 'Related records retrieved successfully'));
  });

  /**
   * Get contact attachments
   * GET /api/bigin/contacts/:contactId/attachments
   */
  getContactAttachments = AsyncHandler.wrap(async (req, res) => {
    const { contactId } = req.params;

    const result = await biginAPIService.getAttachments(contactId);
    res.json(ApiResponse.success(result, 'Attachments retrieved successfully'));
  });

  // ==================== COMPANIES ENDPOINTS ====================

  /**
   * List all companies
   * GET /api/bigin/companies
   */
  listAllCompanies = AsyncHandler.wrap(async (req, res) => {
    const { page, perPage, sortBy, sortOrder } = req.query;
    const options = { page, perPage, sortBy, sortOrder };

    const result = await biginAPIService.listAllCompanies(options);
    res.json(ApiResponse.success(result, 'Companies retrieved successfully'));
  });

  /**
   * Get company by ID
   * GET /api/bigin/companies/:companyId
   */
  getCompanyById = AsyncHandler.wrap(async (req, res) => {
    const { companyId } = req.params;

    const result = await biginAPIService.getCompanyById(companyId);
    res.json(ApiResponse.success(result, 'Company retrieved successfully'));
  });

  /**
   * Search companies
   * GET /api/bigin/companies/search?criteria=xxx
   */
  searchCompanies = AsyncHandler.wrap(async (req, res) => {
    const { criteria, page, perPage } = req.query;

    if (!criteria) {
      return res.status(400).json(ApiResponse.error('Search criteria is required', 400));
    }

    const result = await biginAPIService.searchCompanies(criteria, { page, perPage });
    res.json(ApiResponse.success(result, 'Company search completed'));
  });

  // ==================== PRODUCTS ENDPOINTS ====================

  /**
   * List all products
   * GET /api/bigin/products
   */
  listAllProducts = AsyncHandler.wrap(async (req, res) => {
    const { page, perPage, sortBy, sortOrder } = req.query;
    const options = { page, perPage, sortBy, sortOrder };

    const result = await biginAPIService.listAllProducts(options);
    res.json(ApiResponse.success(result, 'Products retrieved successfully'));
  });

  /**
   * Get product by ID
   * GET /api/bigin/products/:productId
   */
  getProductById = AsyncHandler.wrap(async (req, res) => {
    const { productId } = req.params;

    const result = await biginAPIService.getProductById(productId);
    res.json(ApiResponse.success(result, 'Product retrieved successfully'));
  });

  /**
   * Search products
   * GET /api/bigin/products/search?criteria=xxx
   */
  searchProducts = AsyncHandler.wrap(async (req, res) => {
    const { criteria, page, perPage } = req.query;

    if (!criteria) {
      return res.status(400).json(ApiResponse.error('Search criteria is required', 400));
    }

    const result = await biginAPIService.searchProducts(criteria, { page, perPage });
    res.json(ApiResponse.success(result, 'Product search completed'));
  });

  // ==================== PIPELINES ENDPOINTS ====================

  /**
   * List all pipelines
   * GET /api/bigin/pipelines
   */
  listAllPipelines = AsyncHandler.wrap(async (req, res) => {
    const result = await biginAPIService.listAllPipelines();
    res.json(ApiResponse.success(result, 'Pipelines retrieved successfully'));
  });

  /**
   * Get pipeline by ID
   * GET /api/bigin/pipelines/:pipelineId
   */
  getPipelineById = AsyncHandler.wrap(async (req, res) => {
    const { pipelineId } = req.params;

    const result = await biginAPIService.getPipelineById(pipelineId);
    res.json(ApiResponse.success(result, 'Pipeline retrieved successfully'));
  });

  // ==================== DEALS ENDPOINTS ====================

  /**
   * List all deals
   * GET /api/bigin/deals
   */
  listAllDeals = AsyncHandler.wrap(async (req, res) => {
    const { page, perPage, sortBy, sortOrder } = req.query;
    const options = { page, perPage, sortBy, sortOrder };

    const result = await biginAPIService.listAllDeals(options);
    res.json(ApiResponse.success(result, 'Deals retrieved successfully'));
  });

  /**
   * Get deal by ID
   * GET /api/bigin/deals/:dealId
   */
  getDealById = AsyncHandler.wrap(async (req, res) => {
    const { dealId } = req.params;

    const result = await biginAPIService.getDealById(dealId);
    res.json(ApiResponse.success(result, 'Deal retrieved successfully'));
  });

  /**
   * Search deals
   * GET /api/bigin/deals/search?criteria=xxx
   */
  searchDeals = AsyncHandler.wrap(async (req, res) => {
    const { criteria, page, perPage } = req.query;

    if (!criteria) {
      return res.status(400).json(ApiResponse.error('Search criteria is required', 400));
    }

    const result = await biginAPIService.searchDeals(criteria, { page, perPage });
    res.json(ApiResponse.success(result, 'Deal search completed'));
  });

  // ==================== NOTES ENDPOINTS ====================

  /**
   * Get notes for a record
   * GET /api/bigin/notes/:moduleName/:recordId
   */
  getNotes = AsyncHandler.wrap(async (req, res) => {
    const { moduleName, recordId } = req.params;
    const { page, perPage } = req.query;

    const result = await biginAPIService.getNotes(moduleName, recordId, { page, perPage });
    res.json(ApiResponse.success(result, 'Notes retrieved successfully'));
  });

  /**
   * Get note by ID
   * GET /api/bigin/notes/:noteId
   */
  getNoteById = AsyncHandler.wrap(async (req, res) => {
    const { noteId } = req.params;

    const result = await biginAPIService.getNoteById(noteId);
    res.json(ApiResponse.success(result, 'Note retrieved successfully'));
  });

  // ==================== TASKS ENDPOINTS ====================

  /**
   * List all tasks
   * GET /api/bigin/tasks
   */
  listAllTasks = AsyncHandler.wrap(async (req, res) => {
    const { page, perPage, sortBy, sortOrder } = req.query;
    const options = { page, perPage, sortBy, sortOrder };

    const result = await biginAPIService.listAllTasks(options);
    res.json(ApiResponse.success(result, 'Tasks retrieved successfully'));
  });

  /**
   * Get task by ID
   * GET /api/bigin/tasks/:taskId
   */
  getTaskById = AsyncHandler.wrap(async (req, res) => {
    const { taskId } = req.params;

    const result = await biginAPIService.getTaskById(taskId);
    res.json(ApiResponse.success(result, 'Task retrieved successfully'));
  });

  // ==================== EVENTS ENDPOINTS ====================

  /**
   * List all events
   * GET /api/bigin/events
   */
  listAllEvents = AsyncHandler.wrap(async (req, res) => {
    const { page, perPage, sortBy, sortOrder } = req.query;
    const options = { page, perPage, sortBy, sortOrder };

    const result = await biginAPIService.listAllEvents(options);
    res.json(ApiResponse.success(result, 'Events retrieved successfully'));
  });

  /**
   * Get event by ID
   * GET /api/bigin/events/:eventId
   */
  getEventById = AsyncHandler.wrap(async (req, res) => {
    const { eventId } = req.params;

    const result = await biginAPIService.getEventById(eventId);
    res.json(ApiResponse.success(result, 'Event retrieved successfully'));
  });

  // ==================== CALLS ENDPOINTS ====================

  /**
   * List all calls
   * GET /api/bigin/calls
   */
  listAllCalls = AsyncHandler.wrap(async (req, res) => {
    const { page, perPage, sortBy, sortOrder } = req.query;
    const options = { page, perPage, sortBy, sortOrder };

    const result = await biginAPIService.listAllCalls(options);
    res.json(ApiResponse.success(result, 'Calls retrieved successfully'));
  });

  /**
   * Get call by ID
   * GET /api/bigin/calls/:callId
   */
  getCallById = AsyncHandler.wrap(async (req, res) => {
    const { callId } = req.params;

    const result = await biginAPIService.getCallById(callId);
    res.json(ApiResponse.success(result, 'Call retrieved successfully'));
  });

  // ==================== USERS ENDPOINTS ====================

  /**
   * List all users
   * GET /api/bigin/users
   */
  listAllUsers = AsyncHandler.wrap(async (req, res) => {
    const { type, page, perPage } = req.query;
    const options = { type, page, perPage };

    const result = await biginAPIService.listAllUsers(options);
    res.json(ApiResponse.success(result, 'Users retrieved successfully'));
  });

  /**
   * Get user by ID
   * GET /api/bigin/users/:userId
   */
  getUserById = AsyncHandler.wrap(async (req, res) => {
    const { userId } = req.params;

    const result = await biginAPIService.getUserById(userId);
    res.json(ApiResponse.success(result, 'User retrieved successfully'));
  });

  // ==================== SETTINGS ENDPOINTS ====================

  /**
   * Get organization details
   * GET /api/bigin/org
   */
  getOrgDetails = AsyncHandler.wrap(async (req, res) => {
    const result = await biginAPIService.getOrgDetails();
    res.json(ApiResponse.success(result, 'Organization details retrieved successfully'));
  });

  /**
   * Get all modules
   * GET /api/bigin/modules
   */
  getModules = AsyncHandler.wrap(async (req, res) => {
    const result = await biginAPIService.getModules();
    res.json(ApiResponse.success(result, 'Modules retrieved successfully'));
  });

  /**
   * Get module fields
   * GET /api/bigin/fields/:moduleName
   */
  getModuleFields = AsyncHandler.wrap(async (req, res) => {
    const { moduleName } = req.params;

    const result = await biginAPIService.getModuleFields(moduleName);
    res.json(ApiResponse.success(result, 'Module fields retrieved successfully'));
  });

  /**
   * Get custom views
   * GET /api/bigin/custom-views/:moduleName
   */
  getCustomViews = AsyncHandler.wrap(async (req, res) => {
    const { moduleName } = req.params;

    const result = await biginAPIService.getCustomViews(moduleName);
    res.json(ApiResponse.success(result, 'Custom views retrieved successfully'));
  });

  /**
   * Get related lists
   * GET /api/bigin/related-lists/:moduleName
   */
  getRelatedLists = AsyncHandler.wrap(async (req, res) => {
    const { moduleName } = req.params;

    const result = await biginAPIService.getRelatedLists(moduleName);
    res.json(ApiResponse.success(result, 'Related lists retrieved successfully'));
  });
}

module.exports = new BiginController();
