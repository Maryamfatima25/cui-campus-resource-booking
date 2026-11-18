require('dotenv').config({ quiet: true });
const connectDB = require('../src/config/db');
const { User, ClinicSlot, Appointment } = require('../src/models');

(async () => {
  await connectDB(process.env.MONGO_URI);
  await Promise.all([User.init(), ClinicSlot.init(), Appointment.init()]);
  await Promise.all([User.deleteMany({}), ClinicSlot.deleteMany({}), Appointment.deleteMany({})]);

  const staff = await User.create({ name: 'Nurse Sara', email: 'sara@cui.edu.pk', password: 'x', role: 'staff' });
  const ali = await User.create({ name: 'Ali', email: 'ali@cui.edu.pk', password: 'x' });
  const bob = await User.create({ name: 'Bob', email: 'bob@cui.edu.pk', password: 'x' });
  console.log('1. Users created. Ali role =', ali.role);

  const slot = await ClinicSlot.create({
    clinicName: 'General', practitioner: 'Dr. Ayesha',
    startTime: new Date(Date.now() + 86400000),
    endTime: new Date(Date.now() + 86400000 + 900000),
    createdBy: staff._id
  });
  console.log('2. Slot created.');

  const a1 = await Appointment.create({ slot: slot._id, student: ali._id });
  console.log('3. Ali booked the slot. status =', a1.status);

  try {
    await Appointment.create({ slot: slot._id, student: bob._id });
    console.log('4. FAIL: Bob should NOT have been able to book!');
  } catch (e) {
    console.log('4. PASS: Bob blocked. Mongo error code =', e.code, '(11000 = duplicate = our 409)');
  }

  a1.status = 'cancelled';
  await a1.save();
  await Appointment.create({ slot: slot._id, student: bob._id });
  console.log('5. PASS: after Ali cancelled, Bob could book.');

  try {
    await ClinicSlot.create({ clinicName: 'X', practitioner: 'Y',
      startTime: new Date(), endTime: new Date(Date.now() - 1000), createdBy: staff._id });
    console.log('6. FAIL: bad time range was accepted');
  } catch (e) {
    console.log('6. PASS: bad time range rejected:', e.errors.endTime.message);
  }

  await Promise.all([User.deleteMany({}), ClinicSlot.deleteMany({}), Appointment.deleteMany({})]);
  console.log('Cleaned up. Step 2 works!');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });