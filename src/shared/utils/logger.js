const { LOG_LEVELS } = require('../constants');

class Logger {
  static log(level, message, meta = {}) {
    const timestamp = new Date().toISOString();
    const logEntry = {
      timestamp,
      level,
      message,
      ...meta,
    };

    const colors = {
      error: '\x1b[31m',
      warn: '\x1b[33m',
      info: '\x1b[36m',
      debug: '\x1b[90m',
    };

    const reset = '\x1b[0m';
    const color = colors[level] || reset;

    const icon = {
      error: '❌',
      warn: '⚠️',
      info: 'ℹ️',
      debug: '🔍',
    }[level] || '•';

    console.log(`${color}${icon} [${timestamp}] ${level.toUpperCase()}: ${message}${reset}`);

    if (Object.keys(meta).length > 0) {
      console.log(`${color}${JSON.stringify(meta, null, 2)}${reset}`);
    }
  }

  static error(message, meta = {}) {
    this.log(LOG_LEVELS.ERROR, message, meta);
  }

  static warn(message, meta = {}) {
    this.log(LOG_LEVELS.WARN, message, meta);
  }

  static info(message, meta = {}) {
    this.log(LOG_LEVELS.INFO, message, meta);
  }

  static debug(message, meta = {}) {
    if (process.env.NODE_ENV === 'development') {
      this.log(LOG_LEVELS.DEBUG, message, meta);
    }
  }

  static request(req) {
    this.info('Incoming request', {
      method: req.method,
      url: req.originalUrl,
      ip: req.ip,
      userAgent: req.get('user-agent'),
    });
  }

  static response(req, res, duration) {
    const level = res.statusCode >= 400 ? LOG_LEVELS.ERROR : LOG_LEVELS.INFO;
    this.log(level, 'Response sent', {
      method: req.method,
      url: req.originalUrl,
      statusCode: res.statusCode,
      duration: `${duration}ms`,
    });
  }
}

module.exports = Logger;
