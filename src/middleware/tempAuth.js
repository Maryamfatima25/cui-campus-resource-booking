// TEMPORARY: replaced by real JWT login in Step 4.
const mongoose = require('mongoose');
const ApiError = require('../utils/ApiError');
const { User } = require('../models');

async function tempAuth(req, res, next) {
  const id = req.get('x-user-id');
  if (!id || !mongoose.isValidObjectId(id)) throw ApiError.unauthorized('Send a valid x-user-id header');
  const user = await User.findById(id);
  if (!user) throw ApiError.unauthorized('Unknown user');
  req.user = { id: user.id, role: user.role };
  next();
}

module.exports = { tempAuth };