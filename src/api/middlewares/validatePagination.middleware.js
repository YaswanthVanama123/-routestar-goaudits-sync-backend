const { ValidationError } = require('../../shared/errors');
const { PAGINATION } = require('../../shared/constants');

const validatePagination = (req, res, next) => {
  try {
    if (req.query.page) {
      const page = parseInt(req.query.page);
      if (isNaN(page) || page < 1) {
        throw new ValidationError('Invalid page number', [
          { field: 'page', message: 'Page must be a positive integer' },
        ]);
      }
      req.query.page = page;
    } else {
      req.query.page = PAGINATION.DEFAULT_PAGE;
    }

    if (req.query.limit) {
      const limit = parseInt(req.query.limit);
      if (isNaN(limit) || limit < 1 || limit > PAGINATION.MAX_LIMIT) {
        throw new ValidationError('Invalid limit', [
          {
            field: 'limit',
            message: `Limit must be between 1 and ${PAGINATION.MAX_LIMIT}`,
          },
        ]);
      }
      req.query.limit = limit;
    } else {
      req.query.limit = PAGINATION.DEFAULT_LIMIT;
    }

    next();
  } catch (error) {
    next(error);
  }
};

module.exports = validatePagination;
