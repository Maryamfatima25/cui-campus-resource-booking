const BASE = process.env.BASE_URL || 'http://localhost:3000';
const API = BASE + '/api/v1';

let total = 0, failed = 0;
function check(label, ok) {
  total++; if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`);
}

async function call(method, path, token, body) {
  const res = await fetch(API + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

async function login(email) {
  const r = await call('POST', '/auth/login', null, { email, password: 'Password123' });
  if (r.status !== 200) throw new Error(`Login failed for ${email}. Did you run: node scripts/seed.js ?`);
  return { token: r.body.data.accessToken, id: r.body.data.user.id };
}

async function stats() {
  const r = await fetch(BASE + '/health');
  return (await r.json()).cache;
}

// Runs a GET and says whether the server answered from the cache (HIT) or the database (MISS)
async function read(path, token) {
  const before = await stats();
  const r = await call('GET', path, token);
  const after = await stats();
  return {
    r,
    hit: after.hits === before.hits + 1 && after.misses === before.misses,
    miss: after.misses === before.misses + 1 && after.hits === before.hits
  };
}

(async () => {
  const s0 = await stats();
  if (!s0) throw new Error('/health has no cache info. Did you re-paste app.js and restart the server?');
  if (s0.redis !== 'ready') throw new Error(`Redis is "${s0.redis}". Run: docker compose up -d`);

  const sara = await login('sara@cui.edu.pk');
  const ali = await login('ali@cui.edu.pk');
  const bob = await login('bob@cui.edu.pk');

  // A unique clinic name keeps our list tiny and separate from other data
  const clinic = `Cache ${Date.now()}`;
  const listUrl = `/slots?clinic=${encodeURIComponent(clinic)}`;
  const start = new Date(Date.now() + 48 * 3600e3);
  const end = new Date(start.getTime() + 15 * 60e3);
  const created = await call('POST', '/slots', sara.token, {
    clinicName: clinic, practitioner: 'Dr. Cache',
    startTime: start.toISOString(), endTime: end.toISOString()
  });
  if (created.status !== 201) throw new Error('Could not create the test slot: ' + JSON.stringify(created.body));
  const slotId = created.body.data.id;
  const find = r => (r.body.data || []).find(s => s.id === slotId);

  // 1. MISS then HIT
  const a = await read(listUrl, sara.token);
  check('1st browse is a MISS (asks MongoDB)', a.miss);
  check('the new slot is listed and available', !!find(a.r) && find(a.r).available === true);
  const b = await read(listUrl, sara.token);
  check('2nd browse is a HIT (read from Redis)', b.hit);
  check('cached answer is identical to the fresh answer', JSON.stringify(a.r.body) === JSON.stringify(b.r.body));
  const c = await read(listUrl, ali.token);
  check('a student reading the same list is also a HIT (slots are shared data)', c.hit);

  // 2. the cache sits BEHIND login
  const anon = await call('GET', listUrl, null);
  check('no token still gets 401 (the cache does not bypass login)', anon.status === 401);

  // 3. booking invalidates
  const booked = await call('POST', '/appointments', ali.token, { slotId });
  check('Ali booking returns 201', booked.status === 201);
  const d = await read(listUrl, bob.token);
  check('after a booking the next browse is a MISS', d.miss);
  check('and it shows available = false (not stale)', find(d.r) && find(d.r).available === false);
  const e = await read(listUrl, bob.token);
  check('then it is cached again (HIT)', e.hit);

  // 4. a failed booking changes nothing
  const dup = await call('POST', '/appointments', bob.token, { slotId });
  check('Bob gets 409 SLOT_TAKEN', dup.status === 409 && dup.body.error.code === 'SLOT_TAKEN');
  const f = await read(listUrl, bob.token);
  check('a FAILED booking does not clear the cache (still a HIT)', f.hit);

  // 5. cancel frees the slot
  await call('PATCH', `/appointments/${booked.body.data.id}/status`, ali.token, { status: 'cancelled' });
  const g = await read(listUrl, bob.token);
  check('after a cancel the next browse is a MISS', g.miss);
  check('and the slot is available = true again', find(g.r) && find(g.r).available === true);

  // 6. staff edit
  await call('PATCH', `/slots/${slotId}`, sara.token, { notes: 'changed by staff' });
  const h = await read(listUrl, ali.token);
  check('after staff edit the list shows the new notes', h.miss && find(h.r) && find(h.r).notes === 'changed by staff');

  // 7. single slot is cached too
  const o1 = await read(`/slots/${slotId}`, ali.token);
  const o2 = await read(`/slots/${slotId}`, ali.token);
  check('GET /slots/:id is a MISS then a HIT', o1.miss && o2.hit);

  // 8. delete
  await call('DELETE', `/slots/${slotId}`, sara.token);
  const i = await read(listUrl, ali.token);
  check('after staff delete the slot is gone from the list', i.miss && !find(i.r));

  console.log(failed === 0 ? `\nAll ${total} checks passed.` : `\n${failed} of ${total} checks FAILED.`);
  process.exit(failed === 0 ? 0 : 1);
})().catch(e => { console.error(e.message); process.exit(1); });