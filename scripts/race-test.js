const BASE = process.env.BASE_URL || 'http://localhost:3000/api/v1';

async function call(method, path, token, body) {
  const res = await fetch(BASE + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

async function login(email) {
  const r = await call('POST', '/auth/login', null, { email, password: 'Password123' });
  if (r.status !== 200) throw new Error(`Login failed for ${email}. Did you run: node scripts/seed.js ?`);
  return r.body.data.accessToken;
}

(async () => {
  const staff = await login('sara@cui.edu.pk');
  const ali = await login('ali@cui.edu.pk');
  const bob = await login('bob@cui.edu.pk');

  const start = new Date(Date.now() + 48 * 3600e3);
  const end = new Date(start.getTime() + 15 * 60e3);
  const slot = await call('POST', '/slots', staff, {
    clinicName: 'Race Test', practitioner: 'Dr. Race',
    startTime: start.toISOString(), endTime: end.toISOString()
  });
  const slotId = slot.body.data.id;
  console.log('Slot created. Now Ali and Bob click at the SAME moment...');

  const [a, b] = await Promise.all([
    call('POST', '/appointments', ali, { slotId }),
    call('POST', '/appointments', bob, { slotId })
  ]);
  console.log('Ali ->', a.status, a.body.error ? a.body.error.code : 'booked');
  console.log('Bob ->', b.status, b.body.error ? b.body.error.code : 'booked');

  const ok = [a.status, b.status].sort().join(',') === '201,409';
  console.log(ok ? 'PASS: exactly one winner and one 409.' : 'FAIL: expected one 201 and one 409.');

  // clean up: cancel the winner's booking, then delete the test slot
  const winner = a.status === 201 ? a : b;
  if (winner.status === 201) {
    await call('PATCH', `/appointments/${winner.body.data.id}/status`, staff, { status: 'cancelled' });
  }
  await call('DELETE', `/slots/${slotId}`, staff);
  process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e.message); process.exit(1); });