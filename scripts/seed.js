require('dotenv').config({ quiet: true });
const connectDB = require('../src/config/db');
const { User } = require('../src/models');

const PASSWORD = 'Password123'; // demo password for ALL test users

const people = [
  { name: 'Nurse Sara',  email: 'sara@cui.edu.pk',  role: 'staff' },
  { name: 'Ali',         email: 'ali@cui.edu.pk',   role: 'student' },
  { name: 'Bob',         email: 'bob@cui.edu.pk',   role: 'student' },
  { name: 'Admin Adnan', email: 'admin@cui.edu.pk', role: 'admin' }
];

(async () => {
  await connectDB(process.env.MONGO_URI);
  await User.init();
  for (const p of people) {
    let u = await User.findOne({ email: p.email }).select('+password');
    if (!u) u = new User(p); else u.set(p);
    u.password = PASSWORD;   // the model hashes it on save
    await u.save();
    console.log(`${u.role.padEnd(8)} ${u.email.padEnd(18)} password: ${PASSWORD}`);
  }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });