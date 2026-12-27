const service = require('../services/appointment.service');

exports.create = async (req, res) => {
  const body = req.body || {};

  const appt = await service.create(req.user, {
    slotId: body.resourceId || body.slotId,
    reason: body.reason
  });

  res.status(201)
    .location(`/api/v1/bookings/${appt.id}`)
    .json({ data: appt });
};

exports.mine = async (req, res) => {
  res.json(await service.list(req.user, req.query));
};

exports.changeStatus = async (req, res) => {
  res.json({
    data: await service.changeStatus(
      req.user,
      req.params.id,
      (req.body || {}).status
    )
  });
};
