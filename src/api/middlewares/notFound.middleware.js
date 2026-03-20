const { HTTP_STATUS } = require('../../shared/constants');

const notFound = (req, res, next) => {
  res.status(HTTP_STATUS.NOT_FOUND).json({
    success: false,
    error: {
      message: `Route ${req.originalUrl} not found`,
      code: 'ROUTE_NOT_FOUND',
      statusCode: HTTP_STATUS.NOT_FOUND,
    },
  });
};

module.exports = notFound;
