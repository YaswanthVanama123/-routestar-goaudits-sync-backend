const errorHandler = require('./errorHandler.middleware');
const notFound = require('./notFound.middleware');
const requestLogger = require('./requestLogger.middleware');
const validatePagination = require('./validatePagination.middleware');

module.exports = {
  errorHandler,
  notFound,
  requestLogger,
  validatePagination,
};
