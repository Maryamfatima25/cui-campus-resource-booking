const mongoose = require('mongoose');

const clinicSlotSchema = new mongoose.Schema({
  clinicName: {
    type: String,
    required: [true, 'clinicName is required'],
    trim: true,
    maxlength: 100
  },

  practitioner: {
    type: String,
    required: [true, 'practitioner is required'],
    trim: true,
    maxlength: 100
  },

  resourceType: {
    type: String,
    trim: true,
    maxlength: 50,
    default: 'Other'
  },

  location: {
    type: String,
    trim: true,
    maxlength: 100,
    default: 'CUI Campus'
  },

  capacity: {
    type: Number,
    min: 1,
    default: 1
  },

  startTime: {
    type: Date,
    required: [true, 'startTime is required']
  },

  endTime: {
    type: Date,
    required: [true, 'endTime is required'],
    validate: {
      validator: function (v) {
        return !this.startTime || v > this.startTime;
      },
      message: 'endTime must be after startTime'
    }
  },

  status: {
    type: String,
    enum: {
      values: ['open', 'closed'],
      message: 'status must be open or closed'
    },
    default: 'open'
  },

  notes: {
    type: String,
    trim: true,
    maxlength: 500
  },

  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  }
}, { timestamps: true });

clinicSlotSchema.index({ startTime: 1 });
clinicSlotSchema.index({ clinicName: 1, startTime: 1 });
clinicSlotSchema.index({ resourceType: 1 });

module.exports = mongoose.model('ClinicSlot', clinicSlotSchema);
