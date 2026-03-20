const { HTTP_STATUS } = require('../constants');

class ApiResponse {
  static success(data, message = 'Success', meta = {}) {
    return {
      success: true,
      message,
      data,
      meta,
      timestamp: new Date().toISOString(),
    };
  }

  static created(data, message = 'Resource created successfully') {
    return {
      success: true,
      message,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  static error(message, errorCode = 'UNKNOWN_ERROR', statusCode = HTTP_STATUS.INTERNAL_SERVER_ERROR) {
    return {
      success: false,
      error: {
        message,
        code: errorCode,
        statusCode,
      },
      timestamp: new Date().toISOString(),
    };
  }

  static paginated(data, pagination) {
    return {
      success: true,
      data,
      pagination: {
        page: pagination.page,
        limit: pagination.limit,
        total: pagination.total,
        totalPages: Math.ceil(pagination.total / pagination.limit),
        hasNext: pagination.page * pagination.limit < pagination.total,
        hasPrev: pagination.page > 1,
      },
      timestamp: new Date().toISOString(),
    };
  }
}

module.exports = ApiResponse;
