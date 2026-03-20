const { chromium } = require('playwright');
const { ScraperError } = require('../../shared/errors');
const { Logger } = require('../../shared/utils');
const { SCRAPER } = require('../../shared/constants');

class RouteStarScraperService {
  constructor() {
    this.browser = null;
    this.page = null;
    this.baseUrl = process.env.ROUTESTAR_BASE_URL;
    this.username = process.env.ROUTESTAR_USERNAME;
    this.password = process.env.ROUTESTAR_PASSWORD;
    this.customersUrl = process.env.ROUTESTAR_CUSTOMERS_URL;
  }

  async initialize() {
    try {
      Logger.info('Initializing browser');
      this.browser = await chromium.launch({
        headless: process.env.NODE_ENV === 'production',
        args: ['--no-sandbox', '--disable-setuid-sandbox'],
      });

      this.page = await this.browser.newPage();
      await this.page.setViewportSize(SCRAPER.VIEWPORT);

      Logger.info('Browser initialized successfully');
    } catch (error) {
      Logger.error('Browser initialization failed', { error: error.message });
      throw new ScraperError('Failed to initialize browser', 'INIT', error);
    }
  }

  async login() {
    try {
      Logger.info('Logging into RouteStar');

      await this.page.goto(`${this.baseUrl}/web/login`, {
        waitUntil: 'networkidle',
        timeout: SCRAPER.TIMEOUT.NAVIGATION,
      });

      await this.page.fill('input[name="username"]', this.username);
      await this.page.fill('input[name="password"]', this.password);
      await this.page.click('button[type="submit"]');

      await this.page.waitForNavigation({
        waitUntil: 'networkidle',
        timeout: SCRAPER.TIMEOUT.DEFAULT,
      });

      Logger.info('Login successful');
      return true;
    } catch (error) {
      Logger.error('Login failed', { error: error.message });
      throw new ScraperError('Failed to login to RouteStar', 'LOGIN', error);
    }
  }

  async getTotalPages() {
    try {
      await this.page.waitForSelector('.pagination li[data-lp]', {
        timeout: SCRAPER.TIMEOUT.DEFAULT,
      });

      const totalPages = await this.page.evaluate(() => {
        const pageItems = Array.from(document.querySelectorAll('.pagination li[data-lp]'));
        const pageNumbers = pageItems
          .map(item => parseInt(item.getAttribute('data-lp')))
          .filter(num => !isNaN(num));

        return Math.max(...pageNumbers, 1);
      });

      Logger.info('Total pages detected', { totalPages });
      return totalPages;
    } catch (error) {
      Logger.warn('Could not detect total pages, defaulting to 1', { error: error.message });
      return 1;
    }
  }

  async scrapeCustomersPage(pageNumber = 1) {
    try {
      Logger.info(`Scraping page ${pageNumber}`);

      if (pageNumber === 1) {
        await this.page.goto(this.customersUrl, {
          waitUntil: 'networkidle',
          timeout: SCRAPER.TIMEOUT.NAVIGATION,
        });
      } else {
        await this.page.click(`li[data-lp="${pageNumber}"]`);
        await this.page.waitForTimeout(SCRAPER.TIMEOUT.PAGE_WAIT);
      }

      await this.page.waitForSelector('.htCore tbody tr', {
        timeout: SCRAPER.TIMEOUT.DEFAULT,
      });

      const customers = await this.page.evaluate(() => {
        const rows = Array.from(document.querySelectorAll('.htCore tbody tr'));
        return rows.map(row => {
          const cells = Array.from(row.querySelectorAll('td'));

          const customerLinkElement = cells[0]?.querySelector('a');
          const customerName = customerLinkElement?.textContent?.trim().replace(/<b>|<\/b>/g, '') || '';
          const routestarId = customerLinkElement?.href?.split('/').pop() || '';

          return {
            routestarId,
            customerName,
            address: cells[1]?.textContent?.trim() || '',
            city: cells[2]?.textContent?.trim() || '',
            state: cells[3]?.textContent?.trim() || '',
            zip: cells[4]?.textContent?.trim() || '',
            phone: cells[5]?.querySelector('a')?.textContent?.trim() || '',
            email: cells[6]?.querySelector('a')?.textContent?.trim() || '',
            company: cells[7]?.textContent?.trim() || '',
            active: cells[8]?.querySelector('input[type="checkbox"]')?.checked || false,
            paperless: cells[9]?.querySelector('input[type="checkbox"]')?.checked || false,
            grouping: cells[10]?.textContent?.trim() || '',
            onRoute: cells[11]?.textContent?.trim() || '',
            created: cells[12]?.textContent?.trim() || '',
          };
        }).filter(customer => customer.customerName);
      });

      Logger.info(`Scraped ${customers.length} customers from page ${pageNumber}`);
      return customers;
    } catch (error) {
      Logger.error(`Failed to scrape page ${pageNumber}`, { error: error.message });
      throw new ScraperError(`Failed to scrape page ${pageNumber}`, 'SCRAPE_PAGE', error);
    }
  }

  async scrapeAllCustomers(onProgress) {
    try {
      await this.initialize();
      await this.login();

      await this.page.goto(this.customersUrl, {
        waitUntil: 'networkidle',
        timeout: SCRAPER.TIMEOUT.NAVIGATION,
      });

      const totalPages = await this.getTotalPages();
      Logger.info('Starting full scrape', { totalPages });

      let allCustomers = [];

      for (let page = 1; page <= totalPages; page++) {
        const customers = await this.scrapeCustomersPage(page);
        allCustomers = allCustomers.concat(customers);

        if (onProgress) {
          onProgress({
            currentPage: page,
            totalPages,
            customersScraped: allCustomers.length,
          });
        }

        if (page < totalPages) {
          await this.page.waitForTimeout(1000);
        }
      }

      Logger.info('Scraping completed', {
        totalCustomers: allCustomers.length,
        totalPages,
      });

      return allCustomers;
    } catch (error) {
      Logger.error('Scraping failed', { error: error.message });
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
        Logger.info('Browser closed');
      }
    } catch (error) {
      Logger.error('Error closing browser', { error: error.message });
    }
  }
}

module.exports = RouteStarScraperService;
