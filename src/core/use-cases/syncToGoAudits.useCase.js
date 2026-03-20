const GoAuditsScraperService = require('../../infrastructure/external-services/goAuditsScraper.service');
const goAuditsAPIService = require('../../infrastructure/external-services/goAuditsAPI.service');
const customerService = require('../services/customer.service');
const syncHistoryService = require('../services/syncHistory.service');
const { SYNC_TYPE } = require('../../shared/constants');
const { Logger } = require('../../shared/utils');

class SyncToGoAuditsUseCase {
  async execute(options = {}) {
    let syncRecord = null;

    try {
      syncRecord = await syncHistoryService.createSyncRecord(SYNC_TYPE.GOAUDITS_SYNC);
      await syncHistoryService.markSyncAsRunning(syncRecord.id);

      Logger.info('Starting GoAudits sync', { syncId: syncRecord.id });

      const customers = options.customers || await customerService.getPendingSyncCustomers();

      if (customers.length === 0) {
        Logger.info('No customers to sync');

        await syncHistoryService.markSyncAsCompleted(syncRecord.id, {
          totalRecords: 0,
          successCount: 0,
          failureCount: 0,
          metadata: { message: 'No customers pending sync' },
        });

        return {
          success: true,
          syncId: syncRecord.id,
          totalRecords: 0,
          created: 0,
          skipped: 0,
          failed: 0,
        };
      }

      Logger.info(`Syncing ${customers.length} customers to GoAudits`);

      const results = {
        created: 0,
        skipped: 0,
        failed: 0,
        errors: [],
        apiChecks: 0,
        playwrightCreations: 0,
      };

      let scraper = null;

      for (let i = 0; i < customers.length; i++) {
        const customer = customers[i];

        try {
          const companyName = customer.company || customer.customerName;

          Logger.info(`Processing customer ${i + 1}/${customers.length}`, { companyName });

          const existsViaAPI = await goAuditsAPIService.checkCompanyExists(companyName);
          results.apiChecks++;

          if (existsViaAPI) {
            results.skipped++;
            Logger.info('Company exists (API check)', { companyName });

            await customerService.markCustomerAsSynced(
              customer.id,
              'existing-company'
            );
          } else {
            Logger.info('Company does not exist, creating via Playwright', { companyName });

            if (!scraper) {
              scraper = new GoAuditsScraperService();
              await scraper.initialize();
              await scraper.login();
            }

            const companyData = {
              name: companyName,
              address: customer.address,
              city: customer.city,
              state: customer.state,
              zip: customer.zip,
              phone: customer.phone,
              email: customer.email,
            };

            const createResult = await scraper.createCompany(companyData);
            results.created++;
            results.playwrightCreations++;

            await customerService.markCustomerAsSynced(
              customer.id,
              createResult.companyId
            );

            Logger.info('Company created successfully', { companyName });
          }

          if (options.onProgress) {
            options.onProgress({
              current: i + 1,
              total: customers.length,
              created: results.created,
              skipped: results.skipped,
              failed: results.failed,
            });
          }

          await new Promise(resolve => setTimeout(resolve, 500));
        } catch (error) {
          results.failed++;
          results.errors.push({
            customer: customer.customerName,
            error: error.message,
          });

          await customerService.markCustomerSyncError(customer.id, error.message);

          Logger.error('Failed to sync customer', {
            customerName: customer.customerName,
            error: error.message,
          });
        }
      }

      if (scraper) {
        await scraper.close();
      }

      const syncResults = {
        totalRecords: customers.length,
        successCount: results.created + results.skipped,
        failureCount: results.failed,
        metadata: {
          created: results.created,
          skipped: results.skipped,
          apiChecks: results.apiChecks,
          playwrightCreations: results.playwrightCreations,
          errors: results.errors,
        },
      };

      await syncHistoryService.markSyncAsCompleted(syncRecord.id, syncResults);

      Logger.info('GoAudits sync completed successfully', {
        syncId: syncRecord.id,
        ...syncResults,
      });

      return {
        success: true,
        syncId: syncRecord.id,
        totalRecords: customers.length,
        created: results.created,
        skipped: results.skipped,
        failed: results.failed,
        apiChecks: results.apiChecks,
        playwrightCreations: results.playwrightCreations,
      };
    } catch (error) {
      Logger.error('GoAudits sync failed', {
        syncId: syncRecord?.id,
        error: error.message,
      });

      if (syncRecord) {
        await syncHistoryService.markSyncAsFailed(syncRecord.id, error);
      }

      throw error;
    }
  }

  async syncSingleCustomer(customerId) {
    try {
      Logger.info('Syncing single customer to GoAudits', { customerId });

      const customer = await customerService.getCustomerById(customerId);
      const companyName = customer.company || customer.customerName;

      const existsViaAPI = await goAuditsAPIService.checkCompanyExists(companyName);

      if (existsViaAPI) {
        Logger.info('Company already exists (API check)', { companyName });

        await customerService.markCustomerAsSynced(customerId, 'existing-company');

        return {
          success: true,
          action: 'skipped',
          message: 'Company already exists',
          companyName,
          method: 'api',
        };
      }

      Logger.info('Company does not exist, creating via Playwright', { companyName });

      const scraper = new GoAuditsScraperService();
      const result = await scraper.syncCompany(customer);

      if (result.action === 'created') {
        await customerService.markCustomerAsSynced(customerId, result.companyId);
      }

      Logger.info('Single customer sync completed', { customerId, result });

      return {
        ...result,
        method: 'playwright',
      };
    } catch (error) {
      Logger.error('Single customer sync failed', { customerId, error: error.message });
      await customerService.markCustomerSyncError(customerId, error.message);
      throw error;
    }
  }
}

module.exports = new SyncToGoAuditsUseCase();
