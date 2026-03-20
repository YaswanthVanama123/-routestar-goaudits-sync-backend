const { HTTP_STATUS, ERROR_CODES } = require('../constants');

class BaseError extends Error {
  constructor(message, statusCode, errorCode, isOperational = true) {
    super(message);
    this.statusCode = statusCode;
    this.errorCode = errorCode;
    this.isOperational = isOperational;
    this.timestamp = new Date().toISOString();
    Error.captureStackTrace(this, this.constructor);
  }

  toJSON() {
    return {
      success: false,
      error: {
        message: this.message,
        code: this.errorCode,
        statusCode: this.statusCode,
        timestamp: this.timestamp,
      },
    };
  }
}

class ValidationError extends BaseError {
  constructor(message, details = []) {
    super(message, HTTP_STATUS.BAD_REQUEST, ERROR_CODES.VALIDATION_ERROR);
    this.details = details;
  }

  toJSON() {
    return {
      ...super.toJSON(),
      error: {
        ...super.toJSON().error,
        details: this.details,
      },
    };
  }
}

class NotFoundError extends BaseError {
  constructor(resource, identifier) {
    super(
      `${resource} with identifier '${identifier}' not found`,
      HTTP_STATUS.NOT_FOUND,
      ERROR_CODES.NOT_FOUND
    );
    this.resource = resource;
    this.identifier = identifier;
  }
}

class DuplicateEntryError extends BaseError {
  constructor(resource, field, value) {
    super(
      `${resource} with ${field} '${value}' already exists`,
      HTTP_STATUS.CONFLICT,
      ERROR_CODES.DUPLICATE_ENTRY
    );
    this.resource = resource;
    this.field = field;
    this.value = value;
  }
}

class DatabaseError extends BaseError {
  constructor(message, originalError) {
    super(message, HTTP_STATUS.INTERNAL_SERVER_ERROR, ERROR_CODES.DATABASE_ERROR);
    this.originalError = originalError;
  }
}

class ScraperError extends BaseError {
  constructor(message, step, originalError) {
    super(message, HTTP_STATUS.SERVICE_UNAVAILABLE, ERROR_CODES.SCRAPER_ERROR);
    this.step = step;
    this.originalError = originalError;
  }
}

class ExternalAPIError extends BaseError {
  constructor(service, message, originalError) {
    super(
      `External API error (${service}): ${message}`,
      HTTP_STATUS.SERVICE_UNAVAILABLE,
      ERROR_CODES.EXTERNAL_API_ERROR
    );
    this.service = service;
    this.originalError = originalError;
  }
}

module.exports = {
  BaseError,
  ValidationError,
  NotFoundError,
  DuplicateEntryError,
  DatabaseError,
  ScraperError,
  ExternalAPIError,
};
