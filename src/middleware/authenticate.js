const ApiError = require('../utils/ApiError');
const { verifyAccessToken } = require('../services/token.service');

function authenticate(req, res, next) {
  const [scheme, token] = (req.get('authorization') || '').split(' ');
  if (scheme !== 'Bearer' || !token) throw ApiError.unauthorized('Send header: Authorization: Bearer <token>');
  try {
    const payload = verifyAccessToken(token);
    req.user = { id: payload.sub, role: payload.role };
  } catch (e) {
    throw ApiError.unauthorized(e.name === 'TokenExpiredError' ? 'Token expired' : 'Invalid token');
  }
  next();
}

module.exports = { authenticate };
