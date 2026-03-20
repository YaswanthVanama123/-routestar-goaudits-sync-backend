const { BaseError } = require('../../shared/errors');
const { HTTP_STATUS } = require('../../shared/constants');
const { Logger } = require('../../shared/utils');

class ErrorHandler {
  static handle(err, req, res, next) {
    if (err instanceof BaseError) {
      Logger.error('Operational error', {
        errorCode: err.errorCode,
        message: err.message,
        url: req.originalUrl,
      });

      return res.status(err.statusCode).json(err.toJSON());
    }

    if (err.name === 'ValidationError' && err.errors) {
      const details = Object.values(err.errors).map(error => ({
        field: error.path,
        message: error.message,
      }));

      Logger.error('Mongoose validation error', { details });

      return res.status(HTTP_STATUS.BAD_REQUEST).json({
        success: false,
        error: {
          message: 'Validation failed',
          code: 'VALIDATION_ERROR',
          statusCode: HTTP_STATUS.BAD_REQUEST,
          details,
        },
      });
    }

    if (err.code === 11000) {
      const field = Object.keys(err.keyPattern)[0];
      const value = err.keyValue[field];

      Logger.error('Duplicate key error', { field, value });

      return res.status(HTTP_STATUS.CONFLICT).json({
        success: false,
        error: {
          message: `${field} '${value}' already exists`,
          code: 'DUPLICATE_ENTRY',
          statusCode: HTTP_STATUS.CONFLICT,
        },
      });
    }

    Logger.error('Unhandled error', {
      message: err.message,
      stack: err.stack,
      url: req.originalUrl,
    });

    res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
      success: false,
      error: {
        message: process.env.NODE_ENV === 'production'
          ? 'Internal server error'
          : err.message,
        code: 'INTERNAL_SERVER_ERROR',
        statusCode: HTTP_STATUS.INTERNAL_SERVER_ERROR,
      },
    });
  }
}

module.exports = ErrorHandler.handle;
