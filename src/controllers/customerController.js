const customerService = require('../services/customerService');
const RouteStarScraper = require('../services/routeStarScraper');
const SyncHistory = require('../models/SyncHistory');

class CustomerController {
  async getAllCustomers(req, res) {
    try {
      const filters = {
        syncedToGoAudits: req.query.syncedToGoAudits,
        active: req.query.active,
        search: req.query.search,
      };

      const customers = await customerService.getAllCustomers(filters);

      res.json({
        success: true,
        data: customers,
        total: customers.length,
      });
    } catch (error) {
      console.error('Error fetching customers:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch customers',
        error: error.message,
      });
    }
  }

  async getCustomerById(req, res) {
    try {
      const customer = await customerService.getCustomerById(req.params.id);

      if (!customer) {
        return res.status(404).json({
          success: false,
          message: 'Customer not found',
        });
      }

      res.json({
        success: true,
        data: customer,
      });
    } catch (error) {
      console.error('Error fetching customer:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch customer',
        error: error.message,
      });
    }
  }

  async syncFromRouteStar(req, res) {
    const syncRecord = await SyncHistory.create({
      syncType: 'routestar-fetch',
      status: 'running',
      startedAt: new Date(),
    });

    try {
      console.log('🚀 Starting RouteStar sync...');

      const scraper = new RouteStarScraper();
      const customers = await scraper.scrapeAllCustomers();

      console.log(`📦 Fetched ${customers.length} customers from RouteStar`);

      const results = await customerService.saveCustomers(customers);

      syncRecord.status = 'completed';
      syncRecord.completedAt = new Date();
      syncRecord.totalRecords = customers.length;
      syncRecord.successCount = results.created + results.updated;
      syncRecord.failureCount = results.failed;
      syncRecord.metadata = {
        created: results.created,
        updated: results.updated,
        errors: results.errors,
      };
      await syncRecord.save();

      console.log('✅ Sync completed successfully');

      res.json({
        success: true,
        message: 'RouteStar sync completed',
        data: {
          totalFetched: customers.length,
          created: results.created,
          updated: results.updated,
          failed: results.failed,
          syncId: syncRecord._id,
        },
      });
    } catch (error) {
      console.error('❌ Sync failed:', error);

      syncRecord.status = 'failed';
      syncRecord.completedAt = new Date();
      syncRecord.errors.push({
        error: error.message,
        timestamp: new Date(),
      });
      await syncRecord.save();

      res.status(500).json({
        success: false,
        message: 'RouteStar sync failed',
        error: error.message,
        syncId: syncRecord._id,
      });
    }
  }

  async getStats(req, res) {
    try {
      const stats = await customerService.getStats();

      res.json({
        success: true,
        data: stats,
      });
    } catch (error) {
      console.error('Error fetching stats:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch stats',
        error: error.message,
      });
    }
  }

  async updateCustomer(req, res) {
    try {
      const customer = await customerService.updateCustomer(
        req.params.id,
        req.body
      );

      if (!customer) {
        return res.status(404).json({
          success: false,
          message: 'Customer not found',
        });
      }

      res.json({
        success: true,
        data: customer,
      });
    } catch (error) {
      console.error('Error updating customer:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to update customer',
        error: error.message,
      });
    }
  }

  async deleteCustomer(req, res) {
    try {
      await customerService.deleteCustomer(req.params.id);

      res.json({
        success: true,
        message: 'Customer deleted successfully',
      });
    } catch (error) {
      console.error('Error deleting customer:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to delete customer',
        error: error.message,
      });
    }
  }
}

module.exports = new CustomerController();
