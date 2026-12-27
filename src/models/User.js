
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const ROLES = ['student', 'staff', 'admin'];

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'name is required'],
    trim: true,
    maxlength: 100
  },
  username: {
    type: String,
    unique: true,
    sparse: true,
    lowercase: true,
    trim: true
  },
  email: {
    type: String,
    required: [true, 'email is required'],
    unique: true,
    lowercase: true,
    trim: true,
    match: [/^\S+@\S+\.\S+$/, 'email is not valid']
  },
  password: {
    type: String,
    required: [true, 'password is required'],
    select: false
  },
  role: {
    type: String,
    enum: {
      values: ROLES,
      message: `role must be one of: ${ROLES.join(', ')}`
    },
    default: 'student'
  }
}, { timestamps: true });

// Hash password only when it is created or changed.
userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 10);
});

userSchema.methods.comparePassword = function (plain) {
  return bcrypt.compare(plain, this.password);
};

module.exports = mongoose.model('User', userSchema);
module.exports.ROLES = ROLES;
