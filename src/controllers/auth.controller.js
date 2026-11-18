const service = require('../services/auth.service');
const tokens = require('../services/token.service');

exports.register = async (req, res) => {
  res.status(201).json({ data: await service.register(req.body) });
};

exports.login = async (req, res) => {
  const { user, accessToken, refresh } = await service.login(req.body);
  tokens.setRefreshCookie(res, refresh.raw, refresh.expiresAt);
  res.json({ data: { user, accessToken } });
};

exports.refresh = async (req, res) => {
  const { accessToken, refresh } = await service.refresh(req.cookies?.[tokens.REFRESH_COOKIE]);
  tokens.setRefreshCookie(res, refresh.raw, refresh.expiresAt);
  res.json({ data: { accessToken } });
};

exports.logout = async (req, res) => {
  await service.logout(req.cookies?.[tokens.REFRESH_COOKIE]);
  tokens.clearRefreshCookie(res);
  res.status(204).end();
};

exports.me = async (req, res) => {
  res.json({ data: await service.me(req.user.id) });
};