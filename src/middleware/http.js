const ApiError = require('../utils/ApiError');
const toApiError = require('../utils/toApiError');

// Runs when no route matched
function notFound(req, res, next) {
  next(ApiError.notFound(`Route ${req.method} ${req.originalUrl} does not exist`));
}

// Every error leaves the API in ONE shape
function errorHandler(err, req, res, next) {
  const apiErr = toApiError(err);
  res.status(apiErr.status).json({
    error: {
      status: apiErr.status,
      code: apiErr.code,
      message: apiErr.message,
      details: apiErr.details
    }
  });
}

module.exports = { notFound, errorHandler };