class ApiError extends Error {
  constructor(status, code, message, details = []) {
    super(message);
    this.status = status;   // HTTP status number, like 404
    this.code = code;       // short machine word, like 'SLOT_TAKEN'
    this.details = details; // optional list of { field, message }
  }
  static badRequest(msg, details)    { return new ApiError(400, 'BAD_REQUEST', msg, details); }
  static unauthorized(msg)           { return new ApiError(401, 'UNAUTHORIZED', msg || 'Login required'); }
  static forbidden(msg)              { return new ApiError(403, 'FORBIDDEN', msg || 'You are not allowed to do this'); }
  static notFound(msg)               { return new ApiError(404, 'NOT_FOUND', msg); }
  static conflict(code, msg)         { return new ApiError(409, code, msg); }
  static unprocessable(msg, details) { return new ApiError(422, 'VALIDATION_FAILED', msg, details); }
}

module.exports = ApiError;