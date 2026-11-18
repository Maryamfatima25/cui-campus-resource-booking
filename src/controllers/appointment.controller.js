const service = require('../services/appointment.service');

exports.list = async (req, res) => {
  res.json(await service.list(req.user, req.query));
};

exports.listForSlot = async (req, res) => {
  res.json(await service.listForSlot(req.user, req.params.id, req.query));
};

exports.get = async (req, res) => {
  res.json({ data: await service.get(req.user, req.params.id) });
};

exports.create = async (req, res) => {
  const appt = await service.create(req.user, req.body);
  res.status(201).location(`/api/v1/appointments/${appt.id}`).json({ data: appt });
};

exports.changeStatus = async (req, res) => {
  res.json({ data: await service.changeStatus(req.user, req.params.id, (req.body || {}).status) });
};