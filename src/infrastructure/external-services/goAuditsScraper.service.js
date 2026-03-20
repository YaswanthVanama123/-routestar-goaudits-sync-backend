const { chromium } = require('playwright');
const { ScraperError } = require('../../shared/errors');
const { Logger } = require('../../shared/utils');
const { SCRAPER } = require('../../shared/constants');

class GoAuditsScraperService {
  constructor() {
    this.browser = null;
    this.page = null;
    this.baseUrl = process.env.GOAUDITS_BASE_URL || 'https://admin.goaudits.com';
    this.email = process.env.GOAUDITS_EMAIL;
    this.password = process.env.GOAUDITS_PASSWORD;
  }

  async initialize() {
    try {
      Logger.info('Initializing GoAudits browser');
      this.browser = await chromium.launch({
        headless: process.env.NODE_ENV === 'production',
        args: ['--no-sandbox', '--disable-setuid-sandbox'],
      });

      this.page = await this.browser.newPage();
      await this.page.setViewportSize(SCRAPER.VIEWPORT);

      Logger.info('GoAudits browser initialized successfully');
    } catch (error) {
      Logger.error('GoAudits browser initialization failed', { error: error.message });
      throw new ScraperError('Failed to initialize GoAudits browser', 'INIT', error);
    }
  }

  async login() {
    try {
      Logger.info('Logging into GoAudits');

      await this.page.goto(`${this.baseUrl}/#/authentication/signin`, {
        waitUntil: 'networkidle',
        timeout: SCRAPER.TIMEOUT.NAVIGATION,
      });

      await this.page.waitForSelector('input[formcontrolname="username"]', {
        timeout: SCRAPER.TIMEOUT.DEFAULT,
      });

      await this.page.fill('input[formcontrolname="username"]', this.email);
      await this.page.fill('input[formcontrolname="password"]', this.password);

      await this.page.click('button[type="submit"]:has-text("Login")');

      await this.page.waitForNavigation({
        waitUntil: 'networkidle',
        timeout: SCRAPER.TIMEOUT.DEFAULT,
      });

      const currentUrl = this.page.url();
      if (currentUrl.includes('/authentication/signin')) {
        throw new Error('Login failed - still on signin page');
      }

      Logger.info('GoAudits login successful', { redirectUrl: currentUrl });
      return true;
    } catch (error) {
      Logger.error('GoAudits login failed', { error: error.message });
      throw new ScraperError('Failed to login to GoAudits', 'LOGIN', error);
    }
  }

  async navigateToCompanies() {
    try {
      Logger.info('Navigating to Companies (Clients) page');

      await this.page.goto(`${this.baseUrl}/#/clients`, {
        waitUntil: 'networkidle',
        timeout: SCRAPER.TIMEOUT.NAVIGATION,
      });

      await this.page.waitForSelector('body', { timeout: SCRAPER.TIMEOUT.DEFAULT });

      Logger.info('Navigated to Clients page');
    } catch (error) {
      Logger.error('Failed to navigate to Clients page', { error: error.message });
      throw new ScraperError('Failed to navigate to Clients', 'NAVIGATION', error);
    }
  }

  async checkCompanyExists(companyName) {
    try {
      Logger.info('Checking if company exists', { companyName });

      await this.navigateToCompanies();

      const searchSelector = 'input[placeholder*="Search"], input[type="search"], input[matinput]';
      const searchInput = await this.page.$(searchSelector);

      if (searchInput) {
        await searchInput.fill(companyName);
        await this.page.waitForTimeout(2000);

        const companyExists = await this.page.evaluate((name) => {
          const bodyText = document.body.innerText.toLowerCase();
          return bodyText.includes(name.toLowerCase());
        }, companyName);

        Logger.info('Company existence check', { companyName, exists: companyExists });
        return companyExists;
      }

      const companyExists = await this.page.evaluate((name) => {
        const rows = Array.from(document.querySelectorAll('tr, .company-row, .mat-row'));
        return rows.some(row => row.innerText.toLowerCase().includes(name.toLowerCase()));
      }, companyName);

      Logger.info('Company existence check', { companyName, exists: companyExists });
      return companyExists;
    } catch (error) {
      Logger.error('Error checking company existence', { companyName, error: error.message });
      return false;
    }
  }

  async createCompany(companyData) {
    try {
      Logger.info('Creating company in GoAudits', { companyName: companyData.CompanyName });

      await this.navigateToCompanies();

      // Wait for page to load
      await this.page.waitForTimeout(2000);

      // Click Add Company button
      const addButtonSelectors = [
        'button:has-text("Add")',
        'button:has-text("New")',
        'button:has-text("Create")',
        'button[aria-label*="Add"]',
        'button.add-btn',
        'a:has-text("Add")',
        '.fa-plus',
        'mat-icon:has-text("add")',
      ];

      let addButtonClicked = false;
      for (const selector of addButtonSelectors) {
        try {
          const addButton = await this.page.waitForSelector(selector, { timeout: 3000 });
          if (addButton) {
            await addButton.click();
            addButtonClicked = true;
            Logger.info('Clicked Add Company button');
            break;
          }
        } catch (e) {
          continue;
        }
      }

      if (!addButtonClicked) {
        Logger.warn('Could not find Add Company button, assuming form is already open');
      }

      await this.page.waitForTimeout(2000);

      // Fill Company Name
      const companyNameSelectors = [
        'input[formcontrolname="CompanyName"]',
        'input[formcontrolname="companyName"]',
        'input[name="CompanyName"]',
        'input[placeholder*="Company Name"]',
        '#CompanyName',
      ];

      let fieldFilled = false;
      for (const selector of companyNameSelectors) {
        try {
          const input = await this.page.$(selector);
          if (input) {
            await input.fill(companyData.CompanyName);
            Logger.info('Filled CompanyName field');
            fieldFilled = true;
            break;
          }
        } catch (e) {
          continue;
        }
      }

      if (!fieldFilled) {
        throw new Error('Could not find CompanyName input field');
      }

      // Fill Short Name
      const shortNameSelectors = [
        'input[formcontrolname="ShortName"]',
        'input[formcontrolname="shortName"]',
        'input[name="ShortName"]',
        '#ShortName',
      ];

      for (const selector of shortNameSelectors) {
        try {
          const input = await this.page.$(selector);
          if (input) {
            await input.fill(companyData.ShortName);
            Logger.info('Filled ShortName field');
            break;
          }
        } catch (e) {
          continue;
        }
      }

      // Set ShowLogoInEmail checkbox
      if (companyData.ShowLogoInEmail !== undefined) {
        const checkboxSelectors = [
          'input[formcontrolname="ShowLogoInEmail"]',
          'input[name="ShowLogoInEmail"]',
          '#ShowLogoInEmail',
        ];

        for (const selector of checkboxSelectors) {
          try {
            const checkbox = await this.page.$(selector);
            if (checkbox) {
              const isChecked = await checkbox.isChecked();
              if (companyData.ShowLogoInEmail && !isChecked) {
                await checkbox.check();
              } else if (!companyData.ShowLogoInEmail && isChecked) {
                await checkbox.uncheck();
              }
              Logger.info('Set ShowLogoInEmail checkbox');
              break;
            }
          } catch (e) {
            continue;
          }
        }
      }

      // Fill DefaultStartTime
      if (companyData.DefaultStartTime) {
        const startTimeSelectors = [
          'input[formcontrolname="DefaultStartTime"]',
          'input[name="DefaultStartTime"]',
          '#DefaultStartTime',
        ];

        for (const selector of startTimeSelectors) {
          try {
            const input = await this.page.$(selector);
            if (input) {
              await input.fill(companyData.DefaultStartTime);
              Logger.info('Filled DefaultStartTime field');
              break;
            }
          } catch (e) {
            continue;
          }
        }
      }

      // Fill DefaultCompleteTime
      if (companyData.DefaultCompleteTime) {
        const completeTimeSelectors = [
          'input[formcontrolname="DefaultCompleteTime"]',
          'input[name="DefaultCompleteTime"]',
          '#DefaultCompleteTime',
        ];

        for (const selector of completeTimeSelectors) {
          try {
            const input = await this.page.$(selector);
            if (input) {
              await input.fill(companyData.DefaultCompleteTime);
              Logger.info('Filled DefaultCompleteTime field');
              break;
            }
          } catch (e) {
            continue;
          }
        }
      }

      // Fill RemoveIncompleteAuditsAfterDays
      if (companyData.RemoveIncompleteAuditsAfterDays) {
        const daysSelectors = [
          'input[formcontrolname="RemoveIncompleteAuditsAfterDays"]',
          'input[name="RemoveIncompleteAuditsAfterDays"]',
          '#RemoveIncompleteAuditsAfterDays',
        ];

        for (const selector of daysSelectors) {
          try {
            const input = await this.page.$(selector);
            if (input) {
              await input.fill(String(companyData.RemoveIncompleteAuditsAfterDays));
              Logger.info('Filled RemoveIncompleteAuditsAfterDays field');
              break;
            }
          } catch (e) {
            continue;
          }
        }
      }

      // Set ActionPlanExtensionApprover dropdown
      if (companyData.ActionPlanExtensionApprover) {
        const approverSelectors = [
          'select[formcontrolname="ActionPlanExtensionApprover"]',
          'select[name="ActionPlanExtensionApprover"]',
          '#ActionPlanExtensionApprover',
        ];

        for (const selector of approverSelectors) {
          try {
            const select = await this.page.$(selector);
            if (select) {
              await select.selectOption({ label: companyData.ActionPlanExtensionApprover });
              Logger.info('Selected ActionPlanExtensionApprover');
              break;
            }
          } catch (e) {
            continue;
          }
        }
      }

      // Set IsActive checkbox
      if (companyData.IsActive !== undefined) {
        const activeCheckboxSelectors = [
          'input[formcontrolname="IsActive"]',
          'input[name="IsActive"]',
          '#IsActive',
        ];

        for (const selector of activeCheckboxSelectors) {
          try {
            const checkbox = await this.page.$(selector);
            if (checkbox) {
              const isChecked = await checkbox.isChecked();
              if (companyData.IsActive && !isChecked) {
                await checkbox.check();
              } else if (!companyData.IsActive && isChecked) {
                await checkbox.uncheck();
              }
              Logger.info('Set IsActive checkbox');
              break;
            }
          } catch (e) {
            continue;
          }
        }
      }

      await this.page.waitForTimeout(1000);

      // Click Save button
      const saveButtonSelectors = [
        'button:has-text("Save")',
        'button:has-text("Create")',
        'button:has-text("Submit")',
        'button[type="submit"]',
        'button.save-btn',
        'button.btn-primary:has-text("Save")',
      ];

      let saveButton = null;
      for (const selector of saveButtonSelectors) {
        try {
          saveButton = await this.page.$(selector);
          if (saveButton) {
            await saveButton.click();
            Logger.info('Clicked Save button');
            break;
          }
        } catch (e) {
          continue;
        }
      }

      if (!saveButton) {
        throw new Error('Could not find Save button');
      }

      await this.page.waitForTimeout(3000);

      // Try to extract company ID from URL or response
      const companyId = await this.page.evaluate(() => {
        const url = window.location.href;
        const match = url.match(/clients\/(\w+)/);
        return match ? match[1] : null;
      });

      Logger.info('Company created successfully', {
        companyName: companyData.CompanyName,
        companyId: companyId || 'unknown'
      });

      return {
        success: true,
        companyId: companyId || `goaudits-${Date.now()}`,
        companyName: companyData.CompanyName,
      };
    } catch (error) {
      Logger.error('Failed to create company', {
        companyName: companyData.CompanyName,
        error: error.message
      });
      throw new ScraperError('Failed to create company in GoAudits', 'CREATE_COMPANY', error);
    }
  }

  async syncCompany(customerData) {
    try {
      await this.initialize();
      await this.login();

      const companyName = customerData.company || customerData.customerName;

      const exists = await this.checkCompanyExists(companyName);

      if (exists) {
        Logger.info('Company already exists in GoAudits', { companyName });
        return {
          success: true,
          action: 'skipped',
          message: 'Company already exists',
          companyName,
        };
      }

      // Generate short name (first 3 characters)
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

      const result = await this.createCompany(companyData);

      return {
        success: true,
        action: 'created',
        ...result,
      };
    } catch (error) {
      Logger.error('Company sync failed', {
        customerName: customerData.customerName,
        error: error.message
      });
      throw error;
    } finally {
      await this.close();
    }
  }

  async bulkSyncCompanies(customers, onProgress) {
    const results = {
      created: 0,
      skipped: 0,
      failed: 0,
      errors: [],
    };

    try {
      await this.initialize();
      await this.login();

      for (let i = 0; i < customers.length; i++) {
        const customer = customers[i];

        try {
          const companyName = customer.company || customer.customerName;
          const exists = await this.checkCompanyExists(companyName);

          if (exists) {
            results.skipped++;
            Logger.info('Skipping existing company', { companyName });
          } else {
            // Generate short name (first 3 characters)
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

            await this.createCompany(companyData);
            results.created++;
            Logger.info('Company synced', { companyName });
          }

          if (onProgress) {
            onProgress({
              current: i + 1,
              total: customers.length,
              created: results.created,
              skipped: results.skipped,
              failed: results.failed,
            });
          }

          // Delay between companies to avoid rate limiting
          await this.page.waitForTimeout(2000);
        } catch (error) {
          results.failed++;
          results.errors.push({
            customer: customer.customerName,
            error: error.message,
          });
          Logger.error('Failed to sync customer', {
            customerName: customer.customerName,
            error: error.message,
          });
        }
      }

      return results;
    } catch (error) {
      Logger.error('Bulk sync failed', { error: error.message });
      throw error;
    } finally {
      await this.close();
    }
  }

  async close() {
    try {
      if (this.browser) {
        await this.browser.close();
        this.browser = null;
        this.page = null;
        Logger.info('GoAudits browser closed');
      }
    } catch (error) {
      Logger.error('Error closing GoAudits browser', { error: error.message });
    }
  }
}

module.exports = GoAuditsScraperService;
