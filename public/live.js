const EMAILS = {
  ali: 'ali@cui.edu.pk',
  bob: 'bob@cui.edu.pk',
  sara: 'sara@cui.edu.pk',
  admin: 'admin@cui.edu.pk'
};
const EVENTS = ['slot:taken', 'slot:released', 'slot:updated', 'appointment:created', 'appointment:updated'];

const logEl = document.getElementById('log');
const statusEl = document.getElementById('status');
let socket = null;

function add(text) {
  const li = document.createElement('li');
  li.textContent = new Date().toLocaleTimeString() + '  ' + text;
  logEl.prepend(li);
}

document.getElementById('connect').addEventListener('click', async () => {
  if (socket) socket.close();
  logEl.textContent = '';
  const who = document.getElementById('who').value;

  const res = await fetch('/api/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: EMAILS[who], password: 'Password123' }) // demo password
  });
  if (!res.ok) { statusEl.textContent = 'Login failed (did you run node scripts/seed.js?)'; return; }
  const { data } = await res.json();

  socket = io({ auth: { token: data.accessToken } });
  socket.on('connect_error', e => { statusEl.textContent = 'Refused: ' + e.message; });
  socket.on('ready', r => {
    statusEl.textContent = 'Connected as ' + who + ' (' + r.role + ')';
    add('ready. channels: ' + r.rooms.join(', '));
  });
  socket.on('auth:expired', () => { statusEl.textContent = 'Token expired. Click the button again.'; });
  EVENTS.forEach(ev => socket.on(ev, p => add(ev + '  ' + JSON.stringify(p))));
});