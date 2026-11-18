const mongoose = require('mongoose');

const ROLES = ['student', 'staff', 'admin'];

const userSchema = new mongoose.Schema({
  name:  { type: String, required: [true, 'name is required'], trim: true, maxlength: 100 },
  email: { type: String, required: [true, 'email is required'], unique: true,
           lowercase: true, trim: true,
           match: [/^\S+@\S+\.\S+$/, 'email is not valid'] },
  password: { type: String, required: [true, 'password is required'], select: false },
  role: { type: String, enum: { values: ROLES, message: `role must be one of: ${ROLES.join(', ')}` },
          default: 'student' }
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);
module.exports.ROLES = ROLES;