const { User } = require('../models');
const ApiError = require('../utils/ApiError');
const publicUser = require('../utils/publicUser');
const tokens = require('./token.service');

async function register(body) {
  const { name, email, password } = body || {};
  const details = [];
  if (typeof name !== 'string' || !name.trim()) details.push({ field: 'name', message: 'name is required' });
  if (typeof email !== 'string' || !email.trim()) details.push({ field: 'email', message: 'email is required' });
  if (typeof password !== 'string' || password.length < 8)
    details.push({ field: 'password', message: 'password must be at least 8 characters' });
  if (details.length) throw ApiError.unprocessable('One or more fields are invalid', details);

  // role is NOT read from the body: everyone who registers is a student
  const user = await User.create({ name, email, password });
  return publicUser(user);
}

async function login(body) {
  const { email, password } = body || {};
  if (typeof email !== 'string' || typeof password !== 'string')
    throw ApiError.unprocessable('email and password are required');

  const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');
  // same message for "no such user" and "wrong password" so attackers learn nothing
  if (!user || !(await user.comparePassword(password)))
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Email or password is wrong');

  return {
    user: publicUser(user),
    accessToken: tokens.signAccessToken(user),
    refresh: await tokens.issueRefreshToken(user)
  };
}

// Rotation: the old refresh token is destroyed and a new one is issued
async function refresh(rawToken) {
  const doc = await tokens.findValidRefreshToken(rawToken);
  if (!doc) throw new ApiError(401, 'INVALID_REFRESH_TOKEN', 'Please log in again');
  const user = await User.findById(doc.user);
  await tokens.revokeRefreshToken(rawToken);
  if (!user) throw new ApiError(401, 'INVALID_REFRESH_TOKEN', 'Please log in again');

  return {
    accessToken: tokens.signAccessToken(user),
    refresh: await tokens.issueRefreshToken(user)
  };
}

async function logout(rawToken) {
  await tokens.revokeRefreshToken(rawToken);
}

async function me(userId) {
  const user = await User.findById(userId);
  if (!user) throw ApiError.unauthorized('User no longer exists');
  return publicUser(user);
}

module.exports = { register, login, refresh, logout, me };