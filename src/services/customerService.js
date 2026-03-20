const Customer = require('../models/Customer');

class CustomerService {
  async saveCustomers(customers) {
    const results = {
      created: 0,
      updated: 0,
      failed: 0,
      errors: [],
    };

    for (const customerData of customers) {
      try {
        const existing = await Customer.findOne({
          routestarId: customerData.routestarId,
        });

        if (existing) {
          Object.assign(existing, customerData);
          await existing.save();
          results.updated++;
        } else {
          await Customer.create(customerData);
          results.created++;
        }
      } catch (error) {
        results.failed++;
        results.errors.push({
          customer: customerData.customerName,
          error: error.message,
        });
      }
    }

    return results;
  }

  async getAllCustomers(filters = {}) {
    const query = {};

    if (filters.syncedToGoAudits !== undefined) {
      query.syncedToGoAudits = filters.syncedToGoAudits;
    }

    if (filters.active !== undefined) {
      query.active = filters.active;
    }

    if (filters.search) {
      query.$or = [
        { customerName: new RegExp(filters.search, 'i') },
        { company: new RegExp(filters.search, 'i') },
        { email: new RegExp(filters.search, 'i') },
      ];
    }

    const customers = await Customer.find(query).sort({ customerName: 1 });
    return customers;
  }

  async getCustomerById(id) {
    const customer = await Customer.findById(id);
    return customer;
  }

  async getCustomerByRoutestarId(routestarId) {
    const customer = await Customer.findOne({ routestarId });
    return customer;
  }

  async updateCustomer(id, updateData) {
    const customer = await Customer.findByIdAndUpdate(id, updateData, {
      new: true,
      runValidators: true,
    });
    return customer;
  }

  async markAsSynced(id, goAuditsCompanyId) {
    const customer = await Customer.findByIdAndUpdate(
      id,
      {
        syncedToGoAudits: true,
        goAuditsCompanyId,
        lastSyncedAt: new Date(),
        syncError: null,
      },
      { new: true }
    );
    return customer;
  }

  async markSyncError(id, errorMessage) {
    const customer = await Customer.findByIdAndUpdate(
      id,
      {
        syncedToGoAudits: false,
        syncError: errorMessage,
      },
      { new: true }
    );
    return customer;
  }

  async getStats() {
    const total = await Customer.countDocuments();
    const synced = await Customer.countDocuments({ syncedToGoAudits: true });
    const pending = await Customer.countDocuments({ syncedToGoAudits: false });
    const active = await Customer.countDocuments({ active: true });
    const withErrors = await Customer.countDocuments({
      syncError: { $ne: null },
    });

    return {
      total,
      synced,
      pending,
      active,
      withErrors,
    };
  }

  async deleteCustomer(id) {
    await Customer.findByIdAndDelete(id);
  }
}

module.exports = new CustomerService();
