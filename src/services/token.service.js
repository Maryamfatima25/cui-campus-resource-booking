const jwt = require('jsonwebtoken');
const crypto = require('node:crypto');
const { RefreshToken } = require('../models');

const REFRESH_COOKIE = 'refreshToken';
const COOKIE_PATH = '/api/v1/auth';

const sha256 = v => crypto.createHash('sha256').update(v).digest('hex');

function signAccessToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, process.env.JWT_ACCESS_SECRET,
    { expiresIn: process.env.ACCESS_TOKEN_TTL || '15m' });
}

function verifyAccessToken(token) {
  return jwt.verify(token, process.env.JWT_ACCESS_SECRET);
}

async function issueRefreshToken(user) {
  const days = Number(process.env.REFRESH_TOKEN_TTL_DAYS || 7);
  const raw = crypto.randomBytes(40).toString('hex');
  const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  await RefreshToken.create({ tokenHash: sha256(raw), user: user._id, expiresAt });
  return { raw, expiresAt };
}

async function findValidRefreshToken(raw) {
  if (!raw) return null;
  const doc = await RefreshToken.findOne({ tokenHash: sha256(raw) });
  if (!doc) return null;
  if (doc.expiresAt.getTime() < Date.now()) { await doc.deleteOne(); return null; }
  return doc;
}

async function revokeRefreshToken(raw) {
  if (raw) await RefreshToken.deleteOne({ tokenHash: sha256(raw) });
}

function setRefreshCookie(res, raw, expiresAt) {
  res.cookie(REFRESH_COOKIE, raw, {
    httpOnly: true,        // JavaScript in the browser cannot read it
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: COOKIE_PATH,     // only sent to the auth routes
    expires: expiresAt
  });
}

const clearRefreshCookie = res => res.clearCookie(REFRESH_COOKIE, { path: COOKIE_PATH });

module.exports = {
  REFRESH_COOKIE, signAccessToken, verifyAccessToken, issueRefreshToken,
  findValidRefreshToken, revokeRefreshToken, setRefreshCookie, clearRefreshCookie
};