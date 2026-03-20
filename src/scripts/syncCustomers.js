require('dotenv').config();
const connectDB = require('../config/database');
const RouteStarScraper = require('../services/routeStarScraper');
const customerService = require('../services/customerService');
const SyncHistory = require('../models/SyncHistory');

const runSync = async () => {
  console.log('🚀 Starting RouteStar customer sync...\n');

  const syncRecord = await SyncHistory.create({
    syncType: 'routestar-fetch',
    status: 'running',
    startedAt: new Date(),
  });

  try {
    const scraper = new RouteStarScraper();
    const customers = await scraper.scrapeAllCustomers();

    console.log(`\n📦 Fetched ${customers.length} customers from RouteStar`);
    console.log('💾 Saving to database...\n');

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

    console.log('✅ Sync completed successfully!');
    console.log(`   Created: ${results.created}`);
    console.log(`   Updated: ${results.updated}`);
    console.log(`   Failed: ${results.failed}`);

    if (results.errors.length > 0) {
      console.log('\n⚠️  Errors:');
      results.errors.forEach(err => {
        console.log(`   - ${err.customer}: ${err.error}`);
      });
    }

    process.exit(0);
  } catch (error) {
    console.error('\n❌ Sync failed:', error.message);

    syncRecord.status = 'failed';
    syncRecord.completedAt = new Date();
    syncRecord.errors.push({
      error: error.message,
      timestamp: new Date(),
    });
    await syncRecord.save();

    process.exit(1);
  }
};

connectDB().then(() => {
  runSync();
});
