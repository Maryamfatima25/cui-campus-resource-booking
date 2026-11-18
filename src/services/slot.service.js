const { ClinicSlot, Appointment } = require('../models');
const ApiError = require('../utils/ApiError');
const realtime = require('../realtime');
const cache = require('./cache.service');

const { ACTIVE } = Appointment; // statuses that "use up" a slot
const FIELDS = ['clinicName', 'practitioner', 'startTime', 'endTime', 'status', 'notes'];

const escapeRegex = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Adds  available: true/false  to each slot
async function attachAvailability(slots) {
  const ids = slots.map(s => s._id);
  const taken = new Set(
    (await Appointment.distinct('slot', { slot: { $in: ids }, status: { $in: ACTIVE } })).map(String)
  );
  const now = new Date();
  return slots.map(s => ({
    ...s.toJSON(),
    available: s.status === 'open' && s.startTime > now && !taken.has(String(s._id))
  }));
}

async function findOr404(id) {
  const slot = await ClinicSlot.findById(id);
  if (!slot) throw ApiError.notFound(`Slot '${id}' not found`);
  return slot;
}

// The real database work (only runs on a cache MISS)
async function loadList(q, page, limit) {
  const filter = {};

  if (q.clinic) filter.clinicName = new RegExp(`^${escapeRegex(String(q.clinic))}$`, 'i');

  const start = {};
  if (q.date) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(q.date)) throw ApiError.badRequest('date must look like 2026-12-01');
    const from = new Date(`${q.date}T00:00:00.000Z`);
    start.$gte = from;
    start.$lt = new Date(from.getTime() + 24 * 60 * 60 * 1000);
  }
  if (q.available === 'true') {
    filter.status = 'open';
    start.$gt = new Date();
    const takenIds = await Appointment.distinct('slot', { status: { $in: ACTIVE } });
    filter._id = { $nin: takenIds };
  }
  if (Object.keys(start).length) filter.startTime = start;

  const [items, total] = await Promise.all([
    ClinicSlot.find(filter).sort({ startTime: 1 }).skip((page - 1) * limit).limit(limit),
    ClinicSlot.countDocuments(filter)
  ]);

  return {
    data: await attachAvailability(items),
    meta: { page, limit, total, pages: Math.ceil(total / limit) }
  };
}

async function list(q) {
  const page = Math.max(parseInt(q.page) || 1, 1);
  const limit = Math.min(Math.max(parseInt(q.limit) || 10, 1), 50);

  // Only the things that change the answer go into the key (so "?page=1" and "" share one entry)
  const keyParts = {
    page, limit,
    clinic: q.clinic ? String(q.clinic).toLowerCase() : '',
    date: q.date ? String(q.date) : '',
    available: q.available === 'true'
  };
  return cache.remember('list', keyParts, () => loadList(q, page, limit));
}

async function get(id) {
  return cache.remember('one', { id: String(id) }, async () => {
    const slot = await findOr404(id);
    return (await attachAvailability([slot]))[0];
  });
}

async function create(body, userId) {
  const data = {};
  for (const f of FIELDS) if (body[f] !== undefined) data[f] = body[f];
  const slot = await ClinicSlot.create({ ...data, createdBy: userId }); // client can never choose createdBy
  await cache.invalidateSlots(); // saved -> old cache is wrong -> THEN announce
  const out = (await attachAvailability([slot]))[0];
  realtime.slotChanged('created', out);
  return out;
}

// PUT = replace the WHOLE slot (missing required fields -> 422)
async function replace(id, body) {
  const slot = await findOr404(id);
  for (const f of FIELDS) slot.set(f, f === 'status' ? (body.status ?? 'open') : body[f]);
  await slot.save();
  await cache.invalidateSlots();
  const out = (await attachAvailability([slot]))[0];
  realtime.slotChanged('updated', out);
  return out;
}

// PATCH = change ONLY the fields that were sent
async function update(id, body) {
  const slot = await findOr404(id);
  for (const f of FIELDS) if (body[f] !== undefined) slot.set(f, body[f]);
  await slot.save();
  await cache.invalidateSlots();
  const out = (await attachAvailability([slot]))[0];
  realtime.slotChanged('updated', out);
  return out;
}

async function remove(id) {
  const slot = await findOr404(id);
  const active = await Appointment.exists({ slot: slot._id, status: { $in: ACTIVE } });
  if (active) throw ApiError.conflict('SLOT_HAS_APPOINTMENT', 'Cannot delete a slot that has an active appointment');
  await Appointment.deleteMany({ slot: slot._id }); // only cancelled ones are left
  await slot.deleteOne();
  await cache.invalidateSlots();
  realtime.slotChanged('deleted', { id: slot.id });
}

module.exports = { list, get, create, replace, update, remove };