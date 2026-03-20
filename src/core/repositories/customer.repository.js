const Customer = require('../entities/Customer.entity');
const { NotFoundError, DatabaseError } = require('../../shared/errors');
const { Logger } = require('../../shared/utils');

class CustomerRepository {
  async create(customerData) {
    try {
      const customer = new Customer(customerData);
      await customer.save();
      Logger.info('Customer created', { customerId: customer._id });
      return customer;
    } catch (error) {
      Logger.error('Error creating customer', { error: error.message });
      throw new DatabaseError('Failed to create customer', error);
    }
  }

  async findById(id) {
    try {
      const customer = await Customer.findById(id);
      if (!customer) {
        throw new NotFoundError('Customer', id);
      }
      return customer;
    } catch (error) {
      if (error instanceof NotFoundError) throw error;
      Logger.error('Error finding customer by ID', { id, error: error.message });
      throw new DatabaseError('Failed to find customer', error);
    }
  }

  async findByRoutestarId(routestarId) {
    try {
      return await Customer.findByRoutestarId(routestarId);
    } catch (error) {
      Logger.error('Error finding customer by RouteStar ID', { routestarId, error: error.message });
      throw new DatabaseError('Failed to find customer', error);
    }
  }

  async findAll(filters = {}, options = {}) {
    try {
      const query = this.buildQuery(filters);
      const { page = 1, limit = 50, sort = { createdAt: -1 } } = options;

      const skip = (page - 1) * limit;

      const [customers, total] = await Promise.all([
        Customer.find(query).sort(sort).skip(skip).limit(limit).lean(),
        Customer.countDocuments(query),
      ]);

      return {
        customers,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      };
    } catch (error) {
      Logger.error('Error finding customers', { filters, error: error.message });
      throw new DatabaseError('Failed to find customers', error);
    }
  }

  async search(searchTerm, options = {}) {
    try {
      const query = {
        $or: [
          { customerName: new RegExp(searchTerm, 'i') },
          { company: new RegExp(searchTerm, 'i') },
          { email: new RegExp(searchTerm, 'i') },
          { phone: new RegExp(searchTerm, 'i') },
        ],
      };

      const { page = 1, limit = 50 } = options;
      const skip = (page - 1) * limit;

      const [customers, total] = await Promise.all([
        Customer.find(query).sort({ customerName: 1 }).skip(skip).limit(limit).lean(),
        Customer.countDocuments(query),
      ]);

      return {
        customers,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      };
    } catch (error) {
      Logger.error('Error searching customers', { searchTerm, error: error.message });
      throw new DatabaseError('Failed to search customers', error);
    }
  }

  async update(id, updateData) {
    try {
      const customer = await Customer.findByIdAndUpdate(
        id,
        { $set: updateData },
        { new: true, runValidators: true }
      );

      if (!customer) {
        throw new NotFoundError('Customer', id);
      }

      Logger.info('Customer updated', { customerId: id });
      return customer;
    } catch (error) {
      if (error instanceof NotFoundError) throw error;
      Logger.error('Error updating customer', { id, error: error.message });
      throw new DatabaseError('Failed to update customer', error);
    }
  }

  async upsert(routestarId, customerData) {
    try {
      const customer = await Customer.findOneAndUpdate(
        { routestarId },
        { $set: customerData },
        { new: true, upsert: true, runValidators: true }
      );

      Logger.info('Customer upserted', { routestarId });
      return customer;
    } catch (error) {
      Logger.error('Error upserting customer', { routestarId, error: error.message });
      throw new DatabaseError('Failed to upsert customer', error);
    }
  }

  async delete(id) {
    try {
      const customer = await Customer.findByIdAndDelete(id);
      if (!customer) {
        throw new NotFoundError('Customer', id);
      }
      Logger.info('Customer deleted', { customerId: id });
      return customer;
    } catch (error) {
      if (error instanceof NotFoundError) throw error;
      Logger.error('Error deleting customer', { id, error: error.message });
      throw new DatabaseError('Failed to delete customer', error);
    }
  }

  async getStats() {
    try {
      return await Customer.getStats();
    } catch (error) {
      Logger.error('Error getting customer stats', { error: error.message });
      throw new DatabaseError('Failed to get stats', error);
    }
  }

  async findPendingSync() {
    try {
      return await Customer.findPendingSync();
    } catch (error) {
      Logger.error('Error finding pending sync customers', { error: error.message });
      throw new DatabaseError('Failed to find pending sync customers', error);
    }
  }

  /**
   * Find customers by date range (based on createdAt)
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @returns {Array} Customers
   */
  async findByDateRange(startDate, endDate) {
    try {
      const customers = await Customer.find({
        createdAt: {
          $gte: startDate,
          $lte: endDate,
        },
      })
        .sort({ createdAt: -1 })
        .lean();

      Logger.info('Customers found by date range', {
        count: customers.length,
        startDate,
        endDate,
      });

      return customers;
    } catch (error) {
      Logger.error('Error finding customers by date range', {
        startDate,
        endDate,
        error: error.message,
      });
      throw new DatabaseError('Failed to find customers by date range', error);
    }
  }

  buildQuery(filters) {
    const query = {};

    if (filters.syncedToGoAudits !== undefined) {
      query.syncedToGoAudits = filters.syncedToGoAudits === 'true' || filters.syncedToGoAudits === true;
    }

    if (filters.active !== undefined) {
      query.active = filters.active === 'true' || filters.active === true;
    }

    if (filters.city) {
      query.city = new RegExp(filters.city, 'i');
    }

    if (filters.state) {
      query.state = filters.state.toUpperCase();
    }

    if (filters.company) {
      query.company = new RegExp(filters.company, 'i');
    }

    return query;
  }
}

module.exports = new CustomerRepository();
