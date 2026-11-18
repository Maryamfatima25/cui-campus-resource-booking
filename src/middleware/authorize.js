const ApiError = require('../utils/ApiError');

// authorize('staff', 'admin') lets ONLY those roles through, others get 403
function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user) return next(ApiError.unauthorized());
    if (!roles.includes(req.user.role)) {
      return next(ApiError.forbidden(`Role '${req.user.role}' cannot do this`));
    }
    next();
  };
}

module.exports = { authorize };