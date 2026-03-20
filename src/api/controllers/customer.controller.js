const customerService = require('../../core/services/customer.service');
const syncRouteStarCustomersUseCase = require('../../core/use-cases/syncRouteStarCustomers.useCase');
const { ApiResponse, AsyncHandler, CSVExporter } = require('../../shared/utils');
const { HTTP_STATUS } = require('../../shared/constants');

class CustomerController {
  getAllCustomers = AsyncHandler.wrap(async (req, res) => {
    const filters = {
      syncedToGoAudits: req.query.syncedToGoAudits,
      active: req.query.active,
      city: req.query.city,
      state: req.query.state,
      company: req.query.company,
    };

    const options = {
      page: req.query.page,
      limit: req.query.limit,
      sort: req.query.sort ? JSON.parse(req.query.sort) : { createdAt: -1 },
    };

    const result = await customerService.getAllCustomers(filters, options);

    res.json(
      ApiResponse.paginated(result.customers, result.pagination)
    );
  });

  getCustomerById = AsyncHandler.wrap(async (req, res) => {
    const customer = await customerService.getCustomerById(req.params.id);
    res.json(ApiResponse.success(customer, 'Customer retrieved successfully'));
  });

  searchCustomers = AsyncHandler.wrap(async (req, res) => {
    const { search } = req.query;

    const options = {
      page: req.query.page,
      limit: req.query.limit,
    };

    const result = await customerService.searchCustomers(search, options);

    res.json(
      ApiResponse.paginated(result.customers, result.pagination)
    );
  });

  createCustomer = AsyncHandler.wrap(async (req, res) => {
    const customer = await customerService.createCustomer(req.body);
    res
      .status(HTTP_STATUS.CREATED)
      .json(ApiResponse.created(customer, 'Customer created successfully'));
  });

  updateCustomer = AsyncHandler.wrap(async (req, res) => {
    const customer = await customerService.updateCustomer(req.params.id, req.body);
    res.json(ApiResponse.success(customer, 'Customer updated successfully'));
  });

  deleteCustomer = AsyncHandler.wrap(async (req, res) => {
    await customerService.deleteCustomer(req.params.id);
    res
      .status(HTTP_STATUS.NO_CONTENT)
      .send();
  });

  getStats = AsyncHandler.wrap(async (req, res) => {
    const stats = await customerService.getStats();
    res.json(ApiResponse.success(stats, 'Statistics retrieved successfully'));
  });

  syncFromRouteStar = AsyncHandler.wrap(async (req, res) => {
    const result = await syncRouteStarCustomersUseCase.execute();

    res.json(
      ApiResponse.success(
        result,
        `Sync completed: ${result.successCount} customers processed`
      )
    );
  });

  markAsSynced = AsyncHandler.wrap(async (req, res) => {
    const { goAuditsCompanyId } = req.body;
    const customer = await customerService.markCustomerAsSynced(
      req.params.id,
      goAuditsCompanyId
    );
    res.json(ApiResponse.success(customer, 'Customer marked as synced'));
  });

  /**
   * Export customers to CSV with date range filter
   * Exports: Customer Name, Address, Pincode, Email
   */
  exportCustomers = AsyncHandler.wrap(async (req, res) => {
    const { startDate, endDate } = req.query;

    // Validate date range
    if (!startDate || !endDate) {
      return res.status(HTTP_STATUS.BAD_REQUEST).json(
        ApiResponse.error('Start date and end date are required')
      );
    }

    // Get customers within date range
    const customers = await customerService.getCustomersForExport(startDate, endDate);

    // Define CSV columns
    const columns = [
      { key: 'customerName', label: 'Customer Name' },
      { key: 'address', label: 'Address' },
      { key: 'city', label: 'City' },
      { key: 'state', label: 'State' },
      { key: 'zip', label: 'Pincode' },
      { key: 'email', label: 'Email' },
      { key: 'phone', label: 'Phone' },
      { key: 'company', label: 'Company' },
      { key: 'createdAt', label: 'Created Date' },
    ];

    // Send CSV response
    CSVExporter.sendCSVResponse(res, customers, columns, 'routestar_customers');
  });
}

module.exports = new CustomerController();
