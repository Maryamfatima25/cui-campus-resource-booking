
require('dotenv').config({ quiet: true });
const connectDB = require('../src/config/db');
const { User } = require('../src/models');

const PASSWORD = 'Password123';

const people = [
  {
    name: 'Nurse Sara',
    username: 'sara',
    email: 'sara@cui.edu.pk',
    role: 'staff'
  },
  {
    name: 'Ali',
    username: 'ali',
    email: 'ali@cui.edu.pk',
    role: 'student'
  },
  {
    name: 'Bob',
    username: 'bob',
    email: 'bob@cui.edu.pk',
    role: 'student'
  },
  {
    name: 'Admin Adnan',
    username: 'admin',
    email: 'admin@cui.edu.pk',
    role: 'admin'
  },
  {
    name: 'Final Term Student',
    username: 'student1',
    email: 'student1@cui.edu.pk',
    role: 'student',
    password: 'pass1234'
  },
  {
    name: 'Final Term Staff',
    username: 'staff1',
    email: 'staff1@cui.edu.pk',
    role: 'staff',
    password: 'pass1234'
  }
];

(async () => {
  await connectDB(process.env.MONGO_URI);
  await User.init();

  for (const p of people) {
    let u = await User.findOne({
      $or: [{ email: p.email }, { username: p.username }]
    }).select('+password');

    if (!u) {
      u = new User(p);
    } else {
      u.set({
        name: p.name,
        username: p.username,
        email: p.email,
        role: p.role
      });
    }

    u.password = p.password || PASSWORD;
    await u.save();

    console.log(`${u.role.padEnd(8)} ${u.username.padEnd(10)} password: ${p.password || PASSWORD}`);
  }

  const mongoose = require('mongoose');
  await mongoose.disconnect();
  console.log('Database connection closed.');
  process.exit(0);
})().catch(e => {
  console.error(e);
  process.exit(1);
});
