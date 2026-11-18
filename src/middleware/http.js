const ApiError = require('../utils/ApiError');
const toApiError = require('../utils/toApiError');

// 415: if a write request sends a body, it must be JSON
function requireJson(req, res, next) {
  const hasBody = Number(req.get('content-length')) > 0 || req.get('transfer-encoding');
  if (hasBody && ['POST', 'PUT', 'PATCH'].includes(req.method) && !req.is('application/json')) {
    return next(new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Content-Type must be application/json'));
  }
  next();
}

// 404: no route matched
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

module.exports = { requireJson, notFound, errorHandler };