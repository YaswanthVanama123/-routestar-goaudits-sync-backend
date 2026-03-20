const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const config = require('./config');
const databaseService = require('./infrastructure/database/database.service');
const apiRoutes = require('./api/routes');
const { errorHandler, notFound, requestLogger } = require('./api/middlewares');
const { Logger } = require('./shared/utils');
const syncCompletedAuditsJob = require('./jobs/syncCompletedAudits.job');

class Application {
  constructor() {
    this.app = express();
    this.port = config.port;
  }

  async initialize() {
    await this.connectDatabase();
    this.setupMiddlewares();
    this.setupRoutes();
    this.setupErrorHandling();
  }

  async connectDatabase() {
    await databaseService.connect();
  }

  setupMiddlewares() {
    this.app.use(helmet());
    this.app.use(compression());
    this.app.use(cors(config.cors));
    this.app.use(express.json({ limit: '10mb' }));
    this.app.use(express.urlencoded({ extended: true, limit: '10mb' }));
    this.app.use(requestLogger);
  }

  setupRoutes() {
    this.app.use('/api', apiRoutes);

    this.app.get('/', (req, res) => {
      res.json({
        success: true,
        message: 'RouteStar to GoAudits Sync API',
        version: '1.0.0',
        documentation: '/api/health',
      });
    });
  }

  setupErrorHandling() {
    this.app.use(notFound);
    this.app.use(errorHandler);
  }

  start() {
    this.app.listen(this.port, () => {
      Logger.info('Server started successfully', {
        port: this.port,
        environment: config.nodeEnv,
        database: databaseService.isConnected() ? 'Connected' : 'Disconnected',
      });

      // Start Bigin audit sync scheduled job
      syncCompletedAuditsJob.start();
    });
  }

  async shutdown() {
    Logger.info('Shutting down gracefully...');
    await databaseService.disconnect();
    process.exit(0);
  }
}

const application = new Application();

(async () => {
  try {
    await application.initialize();
    application.start();
  } catch (error) {
    Logger.error('Failed to start application', { error: error.message });
    process.exit(1);
  }
})();

process.on('SIGTERM', () => application.shutdown());
process.on('SIGINT', () => application.shutdown());

module.exports = application.app;
