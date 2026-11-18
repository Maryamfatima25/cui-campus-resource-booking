const mongoose = require('mongoose');
const ApiError = require('./ApiError');

function toApiError(err) {
  if (err instanceof ApiError) return err;

  if (err instanceof mongoose.Error.ValidationError) {
    const details = Object.values(err.errors).map(e => ({ field: e.path, message: e.message }));
    return ApiError.unprocessable('One or more fields are invalid', details);
  }
  if (err instanceof mongoose.Error.CastError) {
    return ApiError.badRequest(`'${err.value}' is not a valid ${err.kind} for ${err.path}`);
  }
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || 'value';
    return ApiError.conflict('DUPLICATE_RESOURCE', `A resource with this ${field} already exists`);
  }
  if (err.type === 'entity.parse.failed') {
    return ApiError.badRequest('Request body is not valid JSON');
  }
  console.error(err);
  return new ApiError(500, 'INTERNAL_ERROR', 'Something went wrong');
}

module.exports = toApiError;