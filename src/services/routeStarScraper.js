const { chromium } = require('playwright');

class RouteStarScraper {
  constructor() {
    this.browser = null;
    this.page = null;
    this.baseUrl = process.env.ROUTESTAR_BASE_URL;
    this.username = process.env.ROUTESTAR_USERNAME;
    this.password = process.env.ROUTESTAR_PASSWORD;
    this.customersUrl = process.env.ROUTESTAR_CUSTOMERS_URL;
  }

  async init() {
    console.log('🚀 Launching browser...');
    this.browser = await chromium.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });
    this.page = await this.browser.newPage();
    await this.page.setViewportSize({ width: 1920, height: 1080 });
  }

  async login() {
    try {
      console.log('🔐 Logging into RouteStar...');
      await this.page.goto(`${this.baseUrl}/web/login`, {
        waitUntil: 'networkidle',
        timeout: 60000,
      });

      await this.page.fill('input[name="username"]', this.username);
      await this.page.fill('input[name="password"]', this.password);
      await this.page.click('button[type="submit"]');

      await this.page.waitForNavigation({ waitUntil: 'networkidle', timeout: 30000 });

      console.log('✅ Login successful');
      return true;
    } catch (error) {
      console.error('❌ Login failed:', error.message);
      throw new Error(`Login failed: ${error.message}`);
    }
  }

  async scrapeCustomersPage(pageNumber = 1) {
    try {
      console.log(`📄 Scraping customers page ${pageNumber}...`);

      if (pageNumber === 1) {
        await this.page.goto(this.customersUrl, {
          waitUntil: 'networkidle',
          timeout: 60000,
        });
      } else {
        await this.page.click(`li[data-lp="${pageNumber}"]`);
        await this.page.waitForTimeout(2000);
      }

      await this.page.waitForSelector('.htCore tbody tr', { timeout: 10000 });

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

      console.log(`✅ Scraped ${customers.length} customers from page ${pageNumber}`);
      return customers;
    } catch (error) {
      console.error(`❌ Error scraping page ${pageNumber}:`, error.message);
      throw error;
    }
  }

  async getTotalPages() {
    try {
      await this.page.waitForSelector('.pagination li[data-lp]', { timeout: 10000 });

      const totalPages = await this.page.evaluate(() => {
        const pageItems = Array.from(document.querySelectorAll('.pagination li[data-lp]'));
        const pageNumbers = pageItems
          .map(item => parseInt(item.getAttribute('data-lp')))
          .filter(num => !isNaN(num));

        return Math.max(...pageNumbers, 1);
      });

      console.log(`📊 Total pages: ${totalPages}`);
      return totalPages;
    } catch (error) {
      console.error('❌ Error getting total pages:', error.message);
      return 1;
    }
  }

  async scrapeAllCustomers() {
    try {
      await this.init();
      await this.login();

      await this.page.goto(this.customersUrl, {
        waitUntil: 'networkidle',
        timeout: 60000,
      });

      const totalPages = await this.getTotalPages();
      console.log(`🔢 Total pages to scrape: ${totalPages}`);

      let allCustomers = [];

      for (let page = 1; page <= totalPages; page++) {
        const customers = await this.scrapeCustomersPage(page);
        allCustomers = allCustomers.concat(customers);
        console.log(`📈 Progress: ${page}/${totalPages} pages (${allCustomers.length} customers total)`);

        if (page < totalPages) {
          await this.page.waitForTimeout(1000);
        }
      }

      console.log(`✅ Scraping completed! Total customers: ${allCustomers.length}`);
      return allCustomers;
    } catch (error) {
      console.error('❌ Error scraping customers:', error.message);
      throw error;
    } finally {
      await this.close();
    }
  }

  async close() {
    if (this.browser) {
      await this.browser.close();
      console.log('🔒 Browser closed');
    }
  }
}

module.exports = RouteStarScraper;
