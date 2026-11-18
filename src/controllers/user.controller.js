const service = require('../services/user.service');

exports.list = async (req, res) => {
  res.json({ data: await service.list() });
};

exports.setRole = async (req, res) => {
  res.json({ data: await service.setRole(req.params.id, (req.body || {}).role) });
};