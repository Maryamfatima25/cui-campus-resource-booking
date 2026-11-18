const service = require('../services/slot.service');

exports.list = async (req, res) => {
  res.json(await service.list(req.query));
};

exports.get = async (req, res) => {
  res.json({ data: await service.get(req.params.id) });
};

exports.create = async (req, res) => {
  const slot = await service.create(req.body || {}, req.user.id);
  res.status(201).location(`/api/v1/slots/${slot.id}`).json({ data: slot });
};

exports.replace = async (req, res) => {
  res.json({ data: await service.replace(req.params.id, req.body || {}) });
};

exports.update = async (req, res) => {
  res.json({ data: await service.update(req.params.id, req.body || {}) });
};

exports.remove = async (req, res) => {
  await service.remove(req.params.id);
  res.status(204).end();
};