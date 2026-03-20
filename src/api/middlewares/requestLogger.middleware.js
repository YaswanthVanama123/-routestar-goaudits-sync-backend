const { Logger } = require('../../shared/utils');

const requestLogger = (req, res, next) => {
  const startTime = Date.now();

  res.on('finish', () => {
    const duration = Date.now() - startTime;
    Logger.response(req, res, duration);
  });

  Logger.request(req);
  next();
};

module.exports = requestLogger;
