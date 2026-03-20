const customerRepository = require('../repositories/customer.repository');
const goAuditsScraperService = require('../../infrastructure/external-services/goAuditsScraper.service');
const GoAuditsScraperService = require('../../infrastructure/external-services/goAuditsScraper.service');
const goAuditsAPIService = require('../../infrastructure/external-services/goAuditsAPI.service');
const syncHistoryService = require('../services/syncHistory.service');
const { Logger } = require('../../shared/utils');
const { SYNC_TYPE } = require('../../shared/constants');

class SyncCompaniesToGoAuditsUseCase {
  constructor() {
    this.isRunning = false;
  }

  /**
   * Main execution method to sync companies from RouteStar to GoAudits
   * Uses GoAudits API for fetching existing companies, browser automation for creation
   */
  async execute(options = {}) {
    if (this.isRunning) {
      throw new Error('Company sync is already in progress');
    }

    try {
      this.isRunning = true;
      Logger.info('Starting company sync from RouteStar to GoAudits');

      // Create sync history record
      const syncHistory = await syncHistoryService.createSyncHistory({
        syncType: SYNC_TYPE.GOAUDITS_COMPANY_SYNC,
        startedAt: new Date(),
        status: 'in-progress',
      });

      const results = {
        created: 0,
        skipped: 0,
        failed: 0,
        errors: [],
      };

      // Get all customers from RouteStar database
      const customers = await customerRepository.findAll();
      Logger.info(`Found ${customers.length} customers in RouteStar database`);

      // Get existing companies from GoAudits using API (efficient)
      const existingCompanies = await goAuditsAPIService.getAllCompanies();
      const existingCompanyNames = new Set(
        existingCompanies.map(c => (c.name || c.CompanyName)?.toLowerCase().trim())
      );
      Logger.info(`Found ${existingCompanies.length} existing companies in GoAudits`);

      // Filter customers that need to be created
      const customersToCreate = customers.filter(customer => {
        const companyName = customer.customerName || customer.company;
        if (!companyName) return false;
        return !existingCompanyNames.has(companyName.toLowerCase().trim());
      });

      Logger.info(`${customersToCreate.length} companies need to be created`);
      results.skipped = customers.length - customersToCreate.length;

      // If there are companies to create, use browser automation
      if (customersToCreate.length > 0) {
        const scraperService = new GoAuditsScraperService();

        try {
          // Initialize browser once for all creations
          await scraperService.initialize();
          await scraperService.login();

          for (let i = 0; i < customersToCreate.length; i++) {
            const customer = customersToCreate[i];

            try {
              const companyName = customer.customerName || customer.company;
              const shortName = companyName.substring(0, 3).toUpperCase();

              const companyData = {
                CompanyName: companyName,
                ShortName: shortName,
                ShowLogoInEmail: false,
                DefaultStartTime: '09:00',
                DefaultCompleteTime: '17:00',
                RemoveIncompleteAuditsAfterDays: null,
                ActionPlanExtensionApprover: 'Admin',
                IsActive: true,
              };

              await scraperService.createCompany(companyData);

              // Update customer record
              await customerRepository.update(customer._id, {
                goAuditsSynced: true,
                goAuditsSyncedAt: new Date(),
              });

              results.created++;
              Logger.info(`Successfully created company ${i + 1}/${customersToCreate.length}: ${companyName}`);

              // Delay between creations
              await this.delay(2000);

            } catch (error) {
              results.failed++;
              results.errors.push({
                customer: customer.customerName || customer.company,
                error: error.message,
              });
              Logger.error('Failed to create company', {
                customer: customer.customerName,
                error: error.message,
              });
            }
          }
        } finally {
          // Close browser after all creations
          await scraperService.close();
        }
      }

      // Update sync history
      await syncHistoryService.updateSyncHistory(syncHistory._id, {
        status: 'completed',
        completedAt: new Date(),
        recordsProcessed: customers.length,
        recordsSynced: results.created,
        recordsFailed: results.failed,
        metadata: results,
      });

      Logger.info('Company sync completed', results);
      return results;

    } catch (error) {
      Logger.error('Company sync failed', { error: error.message });
      throw error;
    } finally {
      this.isRunning = false;
    }
  }

  /**
   * Sync a single customer to GoAudits
   * Uses GoAudits API to check if exists, browser automation for creation
   */
  async syncSingleCustomer(customerId) {
    try {
      const customer = await customerRepository.findById(customerId);

      if (!customer) {
        throw new Error(`Customer not found: ${customerId}`);
      }

      const companyName = customer.customerName || customer.company;

      if (!companyName) {
        throw new Error('Customer has no company name');
      }

      // Check if company already exists using API (efficient)
      const existingCompanies = await goAuditsAPIService.getAllCompanies();
      const exists = existingCompanies.some(
        c => (c.name || c.CompanyName)?.toLowerCase().trim() === companyName.toLowerCase().trim()
      );

      if (exists) {
        Logger.info('Company already exists in GoAudits', { companyName });
        return {
          action: 'skipped',
          reason: 'Company already exists in GoAudits',
          companyName,
        };
      }

      // Create company using browser automation
      const scraperService = new GoAuditsScraperService();
      const shortName = companyName.substring(0, 3).toUpperCase();

      const companyData = {
        CompanyName: companyName,
        ShortName: shortName,
        ShowLogoInEmail: false,
        DefaultStartTime: '09:00',
        DefaultCompleteTime: '17:00',
        RemoveIncompleteAuditsAfterDays: null,
        ActionPlanExtensionApprover: 'Admin',
        IsActive: true,
      };

      try {
        await scraperService.initialize();
        await scraperService.login();
        const result = await scraperService.createCompany(companyData);

        // Update customer record
        await customerRepository.update(customerId, {
          goAuditsSynced: true,
          goAuditsSyncedAt: new Date(),
        });

        return {
          action: 'created',
          companyName,
          ...result,
        };
      } finally {
        await scraperService.close();
      }

    } catch (error) {
      Logger.error('Failed to sync single customer', {
        customerId,
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * Get sync status
   */
  getSyncStatus() {
    return {
      isRunning: this.isRunning,
    };
  }

  /**
   * Delay helper
   */
  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

module.exports = new SyncCompaniesToGoAuditsUseCase();
