require('dotenv').config({ quiet: true });
const connectDB = require('../src/config/db');
const { User } = require('../src/models');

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
    const u = await User.findOneAndUpdate(
      { email: p.email },
      { ...p, password: 'temporary-not-a-real-password' },
      { upsert: true, new: true, setDefaultsOnInsert: true, runValidators: true }
    );
    console.log(`${u.role.padEnd(8)} ${u.name.padEnd(12)} ${u.id}`);
  }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });