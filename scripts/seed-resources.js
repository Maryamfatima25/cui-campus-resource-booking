require('dotenv').config({ quiet: true });
const mongoose = require('mongoose');
const connectDB = require('../src/config/db');
const { User, ClinicSlot } = require('../src/models');

function futureSlot(daysAhead, hour) {
  const start = new Date();
  start.setDate(start.getDate() + daysAhead);
  start.setHours(hour, 0, 0, 0);
  const end = new Date(start);
  end.setHours(end.getHours() + 1);
  return { startTime: start, endTime: end };
}

(async () => {
  await connectDB(process.env.MONGO_URI);

  const staff = await User.findOne({ username: 'staff1' });
  if (!staff) throw new Error('staff1 not found. Run npm run seed first.');

  const clinics = [
    {
      clinicName: 'CUI General Consultation Clinic',
      practitioner: 'Demo Practitioner 1',
      resourceType: 'Clinic',
      location: 'CUI Health Centre - Room 1',
      capacity: 1,
      notes: 'Demonstration slot for general consultation appointments.'
    },
    {
      clinicName: 'CUI Dental Clinic',
      practitioner: 'Demo Practitioner 2',
      resourceType: 'Clinic',
      location: 'CUI Health Centre - Room 2',
      capacity: 1,
      notes: 'Demonstration slot for dental consultation appointments.'
    },
    {
      clinicName: 'CUI Follow-up Clinic',
      practitioner: 'Demo Practitioner 3',
      resourceType: 'Clinic',
      location: 'CUI Health Centre - Room 3',
      capacity: 1,
      notes: 'Demonstration slot for follow-up appointments.'
    }
  ];

  for (let i = 0; i < clinics.length; i++) {
    const clinic = clinics[i];
    const times = futureSlot(3 + i, 9 + i);

    const result = await ClinicSlot.updateOne(
      {
        clinicName: clinic.clinicName,
        startTime: times.startTime,
        endTime: times.endTime
      },
      {
        $setOnInsert: {
          ...clinic,
          ...times,
          status: 'open',
          createdBy: staff._id
        }
      },
      { upsert: true }
    );

    console.log(`${clinic.clinicName}: ${result.upsertedCount ? 'created' : 'already exists'}`);
  }

  await mongoose.disconnect();
  console.log('Clinic demo slots seeded successfully.');
})().catch(async error => {
  console.error(error);
  await mongoose.disconnect();
  process.exit(1);
});
