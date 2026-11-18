const { io } = require('socket.io-client');

const BASE = process.env.BASE_URL || 'http://localhost:3000';
const API = BASE + '/api/v1';
const EVENTS = ['slot:taken', 'slot:released', 'slot:updated', 'appointment:created', 'appointment:updated'];
const sleep = ms => new Promise(r => setTimeout(r, ms));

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

function connect(name, token) {
  return new Promise((resolve, reject) => {
    const socket = io(BASE, { auth: { token }, transports: ['websocket'], reconnection: false });
    const client = { name, socket, events: [], rooms: [] };
    EVENTS.forEach(ev => socket.on(ev, p => client.events.push({ ev, p })));
    socket.on('ready', r => { client.rooms = r.rooms; resolve(client); });
    socket.on('connect_error', e => reject(new Error(`${name}: ${e.message}`)));
  });
}

const got = (c, ev) => c.events.filter(e => e.ev === ev);
const clear = (...cs) => cs.forEach(c => { c.events.length = 0; });

(async () => {
  // 0. no token, no connection
  await new Promise(resolve => {
    const s = io(BASE, { transports: ['websocket'], reconnection: false });
    s.on('connect_error', e => { check('connection WITHOUT a token is refused', /UNAUTHORIZED/.test(e.message)); s.close(); resolve(); });
    s.on('connect', () => { check('connection WITHOUT a token is refused', false); s.close(); resolve(); });
  });

  const sara = await login('sara@cui.edu.pk');
  const ali = await login('ali@cui.edu.pk');
  const bob = await login('bob@cui.edu.pk');
  const S = await connect('sara', sara.token);
  const A = await connect('ali', ali.token);
  const B = await connect('bob', bob.token);

  check('staff are put in the staff channel', S.rooms.includes('staff'));
  check('students are NOT in the staff channel', !A.rooms.includes('staff') && !B.rooms.includes('staff'));

  // 1. staff create a slot
  clear(S, A, B);
  const start = new Date(Date.now() + 48 * 3600e3);
  const end = new Date(start.getTime() + 15 * 60e3);
  const slot = await call('POST', '/slots', sara.token, {
    clinicName: 'Live Test', practitioner: 'Dr. Live',
    startTime: start.toISOString(), endTime: end.toISOString()
  });
  const slotId = slot.body.data.id;
  await sleep(400);
  check('everyone gets slot:updated (created) when staff add a slot',
    [S, A, B].every(c => got(c, 'slot:updated').some(e => e.p.change === 'created' && e.p.slotId === slotId)));

  // 2. Ali books
  clear(S, A, B);
  const booked = await call('POST', '/appointments', ali.token, { slotId });
  check('Ali booking returns 201', booked.status === 201);
  const apptId = booked.body.data.id;
  await sleep(400);
  check('everyone gets slot:taken with available=false',
    [S, A, B].every(c => got(c, 'slot:taken').some(e => e.p.slotId === slotId && e.p.available === false)));
  check('slot:taken does not reveal who booked', !JSON.stringify(got(B, 'slot:taken')).includes(ali.id));
  check('Ali gets his own appointment:created', got(A, 'appointment:created').length === 1);
  check('staff get appointment:created', got(S, 'appointment:created').length === 1);
  check('Bob (another student) gets NO appointment:created', got(B, 'appointment:created').length === 0);

  // 3. Bob tries the same slot
  clear(S, A, B);
  const dup = await call('POST', '/appointments', bob.token, { slotId });
  check('Bob gets 409 SLOT_TAKEN', dup.status === 409 && dup.body.error.code === 'SLOT_TAKEN');
  await sleep(400);
  check('a FAILED booking sends no events to anyone', [S, A, B].every(c => c.events.length === 0));

  // 4. staff confirm
  clear(S, A, B);
  await call('PATCH', `/appointments/${apptId}/status`, sara.token, { status: 'confirmed' });
  await sleep(400);
  check('Ali gets appointment:updated (pending -> confirmed)',
    got(A, 'appointment:updated').some(e => e.p.status === 'confirmed' && e.p.previousStatus === 'pending'));
  check('staff get appointment:updated', got(S, 'appointment:updated').length === 1);
  check('Bob hears nothing about Ali', B.events.length === 0);

  // 5. Ali cancels
  clear(S, A, B);
  await call('PATCH', `/appointments/${apptId}/status`, ali.token, { status: 'cancelled' });
  await sleep(400);
  check('everyone gets slot:released with available=true',
    [S, A, B].every(c => got(c, 'slot:released').some(e => e.p.slotId === slotId && e.p.available === true)));
  check('Ali gets appointment:updated (cancelled)',
    got(A, 'appointment:updated').some(e => e.p.status === 'cancelled'));
  check('Bob gets NO appointment:updated', got(B, 'appointment:updated').length === 0);

  // 6. clean up
  clear(S, A, B);
  await call('DELETE', `/slots/${slotId}`, sara.token);
  await sleep(400);
  check('everyone gets slot:updated (deleted)',
    [S, A, B].every(c => got(c, 'slot:updated').some(e => e.p.change === 'deleted' && e.p.slotId === slotId)));

  [S, A, B].forEach(c => c.socket.close());
  console.log(failed === 0 ? `\nAll ${total} checks passed.` : `\n${failed} of ${total} checks FAILED.`);
  process.exit(failed === 0 ? 0 : 1);
})().catch(e => { console.error(e.message); process.exit(1); });