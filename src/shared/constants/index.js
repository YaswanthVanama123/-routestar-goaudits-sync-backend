module.exports = {
  HTTP_STATUS: {
    OK: 200,
    CREATED: 201,
    NO_CONTENT: 204,
    BAD_REQUEST: 400,
    UNAUTHORIZED: 401,
    FORBIDDEN: 403,
    NOT_FOUND: 404,
    CONFLICT: 409,
    UNPROCESSABLE_ENTITY: 422,
    INTERNAL_SERVER_ERROR: 500,
    SERVICE_UNAVAILABLE: 503,
  },

  SYNC_STATUS: {
    PENDING: 'pending',
    RUNNING: 'running',
    COMPLETED: 'completed',
    FAILED: 'failed',
  },

  SYNC_TYPE: {
    ROUTESTAR_FETCH: 'routestar-fetch',
    GOAUDITS_SYNC: 'goaudits-sync',
    BIGIN_AUDIT_SYNC: 'bigin-audit-sync',
    FULL_SYNC: 'full-sync',
  },

  ERROR_CODES: {
    VALIDATION_ERROR: 'VALIDATION_ERROR',
    NOT_FOUND: 'NOT_FOUND',
    DUPLICATE_ENTRY: 'DUPLICATE_ENTRY',
    DATABASE_ERROR: 'DATABASE_ERROR',
    SCRAPER_ERROR: 'SCRAPER_ERROR',
    EXTERNAL_API_ERROR: 'EXTERNAL_API_ERROR',
    AUTHENTICATION_ERROR: 'AUTHENTICATION_ERROR',
  },

  PAGINATION: {
    DEFAULT_PAGE: 1,
    DEFAULT_LIMIT: 50,
    MAX_LIMIT: 100,
  },

  CACHE: {
    TTL: {
      SHORT: 300,
      MEDIUM: 1800,
      LONG: 3600,
    },
  },

  SCRAPER: {
    TIMEOUT: {
      NAVIGATION: 60000,
      DEFAULT: 30000,
      PAGE_WAIT: 2000,
    },
    VIEWPORT: {
      WIDTH: 1920,
      HEIGHT: 1080,
    },
  },

  LOG_LEVELS: {
    ERROR: 'error',
    WARN: 'warn',
    INFO: 'info',
    DEBUG: 'debug',
  },
};
