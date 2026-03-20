const goAuditsAPIService = require('../../infrastructure/external-services/goAuditsAPI.service');
const syncCompaniesToGoAuditsUseCase = require('../../core/use-cases/syncCompaniesToGoAudits.useCase');
const { ApiResponse, AsyncHandler } = require('../../shared/utils');

class GoAuditsController {
  getCompanies = AsyncHandler.wrap(async (req, res) => {
    // Use getAllCompanies instead of getCompaniesList for better compatibility
    const companies = await goAuditsAPIService.getAllCompanies();

    // Transform GoAudits API data to match frontend expectations
    const transformedCompanies = companies.map(company => ({
      id: company.CompanyID?.toString() || company.id,
      name: company.Company || company.CompanyName || company.name,
      companyName: company.Company || company.CompanyName,
      isActive: company.Active !== false && company.IsActive !== false, // Default to true unless explicitly false
      createdAt: company.Updated_On || company.CreatedAt || company.created_at,
      updatedAt: company.Updated_On || company.updated_at,
      // Keep original fields as well for debugging
      ...company
    }));

    res.json(ApiResponse.success(transformedCompanies, 'Companies fetched successfully'));
  });

  getAudits = AsyncHandler.wrap(async (req, res) => {
    const audits = await goAuditsAPIService.getAuditDetails(req.query);

    // Transform GoAudits API data to match frontend expectations
    const transformedAudits = audits.map(audit => ({
      id: audit.AuditID?.toString() || audit.audit_id?.toString() || audit.id,
      name: audit.AuditName || audit.audit_name || audit.name,
      type: audit.AuditTypeName || audit.audit_type_name || audit.auditTypeName || audit.type,
      status: audit.Status || audit.status,
      score: audit.Score || audit.score,
      location: audit.StoreName || audit.store_name || audit.location,
      auditor: audit.AuditorName || audit.auditor_name || audit.auditorName,
      completedDate: audit.AuditDate || audit.audit_date || audit.completed_date || audit.createdDate,
      // Keep original fields
      ...audit
    }));

    res.json(ApiResponse.success(transformedAudits, 'Audits fetched successfully'));
  });

  getAuditById = AsyncHandler.wrap(async (req, res) => {
    const { auditId } = req.params;
    const audit = await goAuditsAPIService.getAuditDetailsById(auditId);
    res.json(ApiResponse.success(audit, 'Audit details fetched successfully'));
  });

  getAuditSummary = AsyncHandler.wrap(async (req, res) => {
    const summary = await goAuditsAPIService.getAuditSummary(req.query);
    res.json(ApiResponse.success(summary, 'Audit summary fetched successfully'));
  });

  getChecklists = AsyncHandler.wrap(async (req, res) => {
    const checklists = await goAuditsAPIService.getChecklists(req.query);

    // Transform GoAudits API data to match frontend expectations
    const transformedChecklists = checklists.map(checklist => ({
      id: checklist.ChecklistID?.toString() || checklist.id,
      name: checklist.ChecklistName || checklist.checklistName || checklist.name,
      category: checklist.category || checklist.Category || 'General',
      companyId: checklist.CompanyID,
      companyName: checklist.Company || checklist.CompanyName,
      createdDate: checklist.Updated_On || checklist.updated_on || checklist.created_date,
      isActive: checklist.isActive !== false && checklist.Active !== false && checklist.IsActive !== false,
      // Keep original fields
      ...checklist
    }));

    res.json(ApiResponse.success(transformedChecklists, 'Checklists fetched successfully'));
  });

  getLocations = AsyncHandler.wrap(async (req, res) => {
    const locations = await goAuditsAPIService.getLocations(req.query);

    // Transform GoAudits API data to match frontend expectations
    const transformedLocations = locations.map(location => ({
      id: location.LocationID?.toString() || location.store_id?.toString() || location.StoreID?.toString() || location.id,
      name: location.Location || location.store_name || location.storeName || location.StoreName || location.name,
      address: location.address || location.Address || '',
      city: location.city || location.City || '',
      state: location.state || location.State || '',
      zipCode: location.zip_code || location.zipCode || location.ZipCode || '',
      companyId: location.CompanyID,
      companyName: location.Company,
      isActive: location.isActive !== false && location.Active !== false && location.IsActive !== false,
      // Keep original fields
      ...location
    }));

    res.json(ApiResponse.success(transformedLocations, 'Locations fetched successfully'));
  });

  getUsers = AsyncHandler.wrap(async (req, res) => {
    const users = await goAuditsAPIService.getUserList(req.query);

    // Transform GoAudits API data to match frontend expectations
    const transformedUsers = users.map((user, index) => ({
      id: user.uid || user.user_id || user.UserId || (index + 1).toString(),
      name: user.FullName || user.fullname || user.full_name || user.user_name || user.name,
      email: user.Email || user.user_name || user.email,
      role: user.Roles || user.role_name || user.roleName || user.role,
      isActive: user.isActive !== false && user.Active !== false && user.active !== false,
      // Keep original fields
      ...user
    }));

    res.json(ApiResponse.success(transformedUsers, 'Users fetched successfully'));
  });

  testAuthentication = AsyncHandler.wrap(async (req, res) => {
    const token = await goAuditsAPIService.authenticate();
    res.json(ApiResponse.success({ token }, 'Authentication successful'));
  });

  // ==================== COMPANY SYNC OPERATIONS ====================

  /**
   * Sync all companies from RouteStar to GoAudits
   */
  syncCompaniesToGoAudits = AsyncHandler.wrap(async (req, res) => {
    const result = await syncCompaniesToGoAuditsUseCase.execute();
    res.json(ApiResponse.success(result, 'Company sync completed successfully'));
  });

  /**
   * Sync a single customer to GoAudits
   */
  syncSingleCompany = AsyncHandler.wrap(async (req, res) => {
    const { customerId } = req.params;
    const result = await syncCompaniesToGoAuditsUseCase.syncSingleCustomer(customerId);
    res.json(ApiResponse.success(result, 'Company synced successfully'));
  });

  /**
   * Get company sync status
   */
  getCompanySyncStatus = AsyncHandler.wrap(async (req, res) => {
    const status = syncCompaniesToGoAuditsUseCase.getSyncStatus();
    res.json(ApiResponse.success(status, 'Sync status retrieved'));
  });

  /**
   * Get all companies from GoAudits API
   */
  getAllGoAuditsCompanies = AsyncHandler.wrap(async (req, res) => {
    const companies = await goAuditsAPIService.getAllCompanies();

    // Transform GoAudits API data to match frontend expectations
    const transformedCompanies = companies.map(company => ({
      id: company.CompanyID?.toString() || company.id,
      name: company.Company || company.CompanyName || company.name,
      companyName: company.Company || company.CompanyName,
      isActive: company.Active !== false && company.IsActive !== false,
      createdAt: company.Updated_On || company.CreatedAt || company.created_at,
      updatedAt: company.Updated_On || company.updated_at,
      // Keep original fields as well
      ...company
    }));

    res.json(ApiResponse.success(transformedCompanies, 'GoAudits companies fetched successfully'));
  });
}

module.exports = new GoAuditsController();
