const mongoose = require('mongoose');
const { Logger } = require('../../shared/utils');

class DatabaseService {
  constructor() {
    this.connection = null;
  }

  async connect() {
    try {
      const options = {
        useNewUrlParser: true,
        useUnifiedTopology: true,
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 5000,
        socketTimeoutMS: 45000,
      };

      this.connection = await mongoose.connect(process.env.MONGODB_URI, options);

      Logger.info('MongoDB connected', {
        host: this.connection.connection.host,
        database: this.connection.connection.name,
      });

      this.setupEventListeners();

      return this.connection;
    } catch (error) {
      Logger.error('MongoDB connection failed', { error: error.message });
      process.exit(1);
    }
  }

  setupEventListeners() {
    mongoose.connection.on('connected', () => {
      Logger.info('Mongoose connected to MongoDB');
    });

    mongoose.connection.on('error', (err) => {
      Logger.error('Mongoose connection error', { error: err.message });
    });

    mongoose.connection.on('disconnected', () => {
      Logger.warn('Mongoose disconnected from MongoDB');
    });

    process.on('SIGINT', async () => {
      await this.disconnect();
      process.exit(0);
    });
  }

  async disconnect() {
    try {
      await mongoose.connection.close();
      Logger.info('MongoDB connection closed');
    } catch (error) {
      Logger.error('Error closing MongoDB connection', { error: error.message });
    }
  }

  isConnected() {
    return mongoose.connection.readyState === 1;
  }

  getConnectionState() {
    const states = ['disconnected', 'connected', 'connecting', 'disconnecting'];
    return states[mongoose.connection.readyState];
  }
}

module.exports = new DatabaseService();
