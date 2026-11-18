const { User } = require('../models');
const ApiError = require('../utils/ApiError');
const publicUser = require('../utils/publicUser');

async function list() {
  return (await User.find().sort({ createdAt: -1 })).map(publicUser);
}

async function setRole(id, role) {
  if (!User.ROLES.includes(role)) {
    throw ApiError.unprocessable('Invalid role',
      [{ field: 'role', message: `role must be one of: ${User.ROLES.join(', ')}` }]);
  }
  const user = await User.findById(id);
  if (!user) throw ApiError.notFound(`User '${id}' not found`);
  user.role = role;
  await user.save();
  return publicUser(user);
}

module.exports = { list, setRole };