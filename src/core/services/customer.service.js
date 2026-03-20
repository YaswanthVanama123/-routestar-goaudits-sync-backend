const customerRepository = require('../repositories/customer.repository');
const { CustomerDTO, CreateCustomerDTO, UpdateCustomerDTO } = require('../../shared/dto/customer.dto');
const { Validator } = require('../../shared/utils');
const { NotFoundError } = require('../../shared/errors');
const { Logger } = require('../../shared/utils');

class CustomerService {
  async createCustomer(customerData) {
    const createDTO = new CreateCustomerDTO(customerData);

    Validator.validateRequired(createDTO, ['customerName']);

    if (createDTO.email) {
      Validator.validateEmail(createDTO.email);
    }

    if (createDTO.phone) {
      Validator.validatePhone(createDTO.phone);
    }

    const customer = await customerRepository.create(createDTO);
    return CustomerDTO.fromModel(customer);
  }

  async getCustomerById(id) {
    const customer = await customerRepository.findById(id);
    return CustomerDTO.fromModel(customer);
  }

  async getAllCustomers(filters = {}, options = {}) {
    const { customers, pagination } = await customerRepository.findAll(filters, options);
    return {
      customers: CustomerDTO.fromModelArray(customers),
      pagination,
    };
  }

  async searchCustomers(searchTerm, options = {}) {
    if (!searchTerm || searchTerm.trim().length < 2) {
      throw new ValidationError('Search term must be at least 2 characters');
    }

    const { customers, pagination } = await customerRepository.search(searchTerm, options);
    return {
      customers: CustomerDTO.fromModelArray(customers),
      pagination,
    };
  }

  async updateCustomer(id, updateData) {
    const updateDTO = new UpdateCustomerDTO(updateData);

    if (updateDTO.email) {
      Validator.validateEmail(updateDTO.email);
    }

    if (updateDTO.phone) {
      Validator.validatePhone(updateDTO.phone);
    }

    const customer = await customerRepository.update(id, updateDTO);
    return CustomerDTO.fromModel(customer);
  }

  async deleteCustomer(id) {
    const customer = await customerRepository.delete(id);
    return CustomerDTO.fromModel(customer);
  }

  async upsertCustomer(routestarId, customerData) {
    const createDTO = new CreateCustomerDTO(customerData);
    const customer = await customerRepository.upsert(routestarId, createDTO);
    return CustomerDTO.fromModel(customer);
  }

  async bulkUpsertCustomers(customersData) {
    const results = {
      created: 0,
      updated: 0,
      failed: 0,
      errors: [],
    };

    for (const customerData of customersData) {
      try {
        const existing = await customerRepository.findByRoutestarId(customerData.routestarId);

        if (existing) {
          await customerRepository.update(existing._id, customerData);
          results.updated++;
        } else {
          await customerRepository.create(customerData);
          results.created++;
        }
      } catch (error) {
        results.failed++;
        results.errors.push({
          customer: customerData.customerName,
          error: error.message,
        });
        Logger.error('Failed to upsert customer', {
          customerName: customerData.customerName,
          error: error.message,
        });
      }
    }

    return results;
  }

  async getStats() {
    return await customerRepository.getStats();
  }

  async getPendingSyncCustomers() {
    const customers = await customerRepository.findPendingSync();
    return CustomerDTO.fromModelArray(customers);
  }

  async markCustomerAsSynced(id, goAuditsCompanyId) {
    const customer = await customerRepository.findById(id);
    await customer.markAsSynced(goAuditsCompanyId);
    return CustomerDTO.fromModel(customer);
  }

  async markCustomerSyncError(id, errorMessage) {
    const customer = await customerRepository.findById(id);
    await customer.markSyncError(errorMessage);
    return CustomerDTO.fromModel(customer);
  }

  /**
   * Get customers for CSV export with date range filter
   * @param {string} startDate - Start date (YYYY-MM-DD)
   * @param {string} endDate - End date (YYYY-MM-DD)
   * @returns {Array} Customers with plain fields for CSV export
   */
  async getCustomersForExport(startDate, endDate) {
    const start = new Date(startDate);
    start.setHours(0, 0, 0, 0);

    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);

    const customers = await customerRepository.findByDateRange(start, end);

    // Return plain objects with formatted dates for CSV export
    return customers.map(customer => ({
      customerName: customer.customerName || '',
      address: customer.address || '',
      city: customer.city || '',
      state: customer.state || '',
      zip: customer.zip || '',
      email: customer.email || '',
      phone: customer.phone || '',
      company: customer.company || '',
      createdAt: customer.createdAt ? new Date(customer.createdAt).toLocaleDateString() : '',
    }));
  }
}

module.exports = new CustomerService();
