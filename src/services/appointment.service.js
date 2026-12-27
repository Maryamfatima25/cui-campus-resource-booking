const { ClinicSlot, Appointment } = require('../models');
const ApiError = require('../utils/ApiError');
const realtime = require('../realtime');
const cache = require('./cache.service');

const { STATUSES } = Appointment;

// The only moves allowed. completed and cancelled are final.
const TRANSITIONS = {
  pending:   ['confirmed', 'cancelled'],
  confirmed: ['completed', 'cancelled'],
  completed: [],
  cancelled: []
};

const isStaffLike = user => user.role === 'staff' || user.role === 'admin';

function paging(q) {
  const page = Math.max(parseInt(q.page) || 1, 1);
  const limit = Math.min(Math.max(parseInt(q.limit) || 10, 1), 50);
  return { page, limit };
}

function checkStatus(status) {
  if (!STATUSES.includes(status)) {
    throw ApiError.badRequest(`status must be one of: ${STATUSES.join(', ')}`);
  }
}

// Shows slot details; staff also see who the student is
function withDetails(query, user) {
  query.populate(
    'slot',
    'clinicName practitioner resourceType startTime endTime status'
  );
  if (isStaffLike(user)) query.populate('student', 'name email');
  return query;
}

async function get(user, id) {
  const filter = { _id: id };
  if (!isStaffLike(user)) filter.student = user.id; // students only see their OWN
  const appt = await withDetails(Appointment.findOne(filter), user);
  if (!appt) throw ApiError.notFound(`Appointment '${id}' not found`);
  return appt;
}

async function list(user, q) {
  const { page, limit } = paging(q);
  const filter = {};

  const clinicSlots = await ClinicSlot.find({
    $or: [
      { resourceType: 'Clinic' },
      { clinicName: 'CUI Health Center' }
    ]
  }).select('_id').lean();

  filter.slot = {
    $in: clinicSlots.map(slot => slot._id)
  };

  if (!isStaffLike(user)) filter.student = user.id; // students: own only. staff/admin: everything
  if (q.status) { checkStatus(q.status); filter.status = q.status; }

  const [items, total] = await Promise.all([
    withDetails(
      Appointment.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
      user
    ),
    Appointment.countDocuments(filter)
  ]);

  return { data: items, meta: { page, limit, total, pages: Math.ceil(total / limit) } };
}

// All appointments of ONE slot (the nested URL). Staff/admin only (the route enforces it).
async function listForSlot(user, slotId, q) {
  const slot = await ClinicSlot.findById(slotId);
  if (!slot) throw ApiError.notFound(`Slot '${slotId}' not found`);

  const isClinic =
    slot.resourceType === 'Clinic' ||
    slot.clinicName === 'CUI Health Center';

  if (!isClinic) {
    throw ApiError.badRequest(
      'Appointments can only be requested for clinic slots'
    );
  }

  const { page, limit } = paging(q);
  const filter = { slot: slot._id };
  if (q.status) { checkStatus(q.status); filter.status = q.status; }

  const [items, total] = await Promise.all([
    withDetails(
      Appointment.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
      user
    ),
    Appointment.countDocuments(filter)
  ]);

  return { data: items, meta: { page, limit, total, pages: Math.ceil(total / limit) } };
}

async function create(user, body) {
  const { slotId, reason } = body || {};
  if (typeof slotId !== 'string' || !/^[0-9a-fA-F]{24}$/.test(slotId)) {
    throw ApiError.unprocessable('slotId is required',
      [{ field: 'slotId', message: 'slotId must be a valid slot id' }]);
  }

  const slot = await ClinicSlot.findById(slotId);
  if (!slot) throw ApiError.notFound(`Slot '${slotId}' not found`);
  if (slot.status !== 'open') throw ApiError.conflict('SLOT_CLOSED', 'This slot is closed');
  if (slot.startTime <= new Date()) throw ApiError.conflict('SLOT_IN_PAST', 'This slot has already started');

  let appt;
  try {
    // The database unique index decides the winner, even if two students click at the same millisecond
    appt = await Appointment.create({ slot: slot._id, student: user.id, reason });
  } catch (err) {
    if (err.code === 11000) throw ApiError.conflict('SLOT_TAKEN', 'Slot already taken');
    throw err;
  }
    await cache.invalidateSlots(); // the slot is no longer available -> old cache is wrong

  // LIVE: the booking is saved, so now tell everyone
  realtime.slotTaken(String(slot._id));
  realtime.appointmentCreated({
    appointmentId: appt.id, slotId: String(slot._id), studentId: String(user.id), status: appt.status
  });

  return get(user, appt.id);
}

async function changeStatus(user, id, next) {
  if (!STATUSES.includes(next)) {
    throw ApiError.unprocessable('Invalid status',
      [{ field: 'status', message: `status must be one of: ${STATUSES.join(', ')}` }]);
  }

  const filter = { _id: id };
  if (!isStaffLike(user)) filter.student = user.id;
  const appt = await Appointment.findOne(filter);
  if (!appt) throw ApiError.notFound(`Appointment '${id}' not found`);

  // Who may ask? Students can only cancel.
  if (!isStaffLike(user) && next !== 'cancelled') {
    throw ApiError.forbidden('Students can only cancel their own appointments');
  }

  // Is the move legal? Forward only.
  if (!TRANSITIONS[appt.status].includes(next)) {
    throw ApiError.conflict('INVALID_TRANSITION', `Cannot change status from '${appt.status}' to '${next}'`);
  }

  // Update only if nobody changed it in the meantime
  const updated = await Appointment.findOneAndUpdate(
    { _id: appt._id, status: appt.status },
    { status: next },
    { new: true }
  );
  if (!updated) {
    throw ApiError.conflict('INVALID_TRANSITION', 'The appointment was just changed by someone else. Reload and try again');
  }
  await cache.invalidateSlots(); // a cancel frees the slot -> old cache is wrong

  // LIVE: the change is saved, so now tell the right people
  realtime.appointmentUpdated({
    appointmentId: updated.id, slotId: String(updated.slot), studentId: String(updated.student),
    status: next, previousStatus: appt.status
  });
  if (next === 'cancelled') {
    // a cancelled booking frees the slot (if it is still open and in the future)
    const slot = await ClinicSlot.findById(updated.slot);
    const available = !!slot && slot.status === 'open' && slot.startTime > new Date();
    realtime.slotReleased(String(updated.slot), available);
  }

  return get(user, id);
}

module.exports = { list, listForSlot, get, create, changeStatus };