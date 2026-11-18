const mongoose = require('mongoose');

const STATUSES = ['pending', 'confirmed', 'completed', 'cancelled'];
const ACTIVE = ['pending', 'confirmed', 'completed']; // these "use up" the slot

const appointmentSchema = new mongoose.Schema({
  slot:    { type: mongoose.Schema.Types.ObjectId, ref: 'ClinicSlot', required: true },
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  status:  { type: String, enum: { values: STATUSES, message: `status must be one of: ${STATUSES.join(', ')}` },
             default: 'pending' },
  reason:  { type: String, trim: true, maxlength: 255 }
}, { timestamps: true });

// THE RULE: only ONE active appointment per slot.
// Cancelled ones are ignored, so a cancelled slot can be booked again.
appointmentSchema.index(
  { slot: 1 },
  { unique: true, partialFilterExpression: { status: { $in: ACTIVE } } }
);
appointmentSchema.index({ student: 1, createdAt: -1 });

module.exports = mongoose.model('Appointment', appointmentSchema);
module.exports.STATUSES = STATUSES;
module.exports.ACTIVE = ACTIVE;
