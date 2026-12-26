const { Server } = require('socket.io');
const { verifyAccessToken } = require('../services/token.service');
const { createAdapter } = require('@socket.io/redis-adapter');
const { createPubSub } = require('../config/redis');

let io = null;

const ROOMS = {
  availability: 'availability',
  staff: 'staff',
  user: id => `user:${id}`
};

function init(httpServer) {
  io = new Server(httpServer, {
    cors: { origin: process.env.CLIENT_ORIGIN || 'http://localhost:3001', credentials: true }
  });

    // Lets several copies of the server share live events through Redis
  const { pub, sub } = createPubSub();
  io.adapter(createAdapter(pub, sub));

  // Runs ONCE per connection: no valid token, no connection
  io.use((socket, next) => {
    const token = socket.handshake.auth && socket.handshake.auth.token;
    if (!token) return next(new Error('UNAUTHORIZED: token missing'));
    try {
      const p = verifyAccessToken(token);
      socket.data.user = { id: p.sub, role: p.role, exp: p.exp };
      next();
    } catch (e) {
      next(new Error(e.name === 'TokenExpiredError' ? 'UNAUTHORIZED: token expired' : 'UNAUTHORIZED: invalid token'));
    }
  });

  io.on('connection', socket => {
    const { id, role, exp } = socket.data.user;

    // The SERVER decides the channels. The client cannot join any it likes.
    const rooms = [ROOMS.availability, ROOMS.user(id)];
    if (role === 'staff' || role === 'admin') rooms.push(ROOMS.staff);
    rooms.forEach(r => socket.join(r));
    socket.emit('ready', { userId: id, role, rooms });

    // When the 15-minute token runs out, the connection ends too
    const timer = setTimeout(() => {
      socket.emit('auth:expired');
      socket.disconnect(true);
    }, Math.max(exp * 1000 - Date.now(), 0));
    socket.on('disconnect', () => clearTimeout(timer));
  });

  return io;
}

// A broken radio must never break a booking
function send(rooms, event, payload) {
  if (!io) return;
  try {
    io.to(rooms).emit(event, { ...payload, at: new Date().toISOString() });
  } catch (e) {
    console.error('realtime emit failed:', e.message);
  }
}

// Everyone: a slot just became unavailable (no student info inside)
function slotTaken(slotId) {
  send(ROOMS.availability, 'slot:taken', { slotId, available: false });
}

// Everyone: a booking was cancelled, the slot may be free again
function slotReleased(slotId, available) {
  send(ROOMS.availability, 'slot:released', { slotId, available });
}

// Everyone: staff created, changed or deleted a slot
function slotChanged(change, slot) {
  send(ROOMS.availability, 'slot:updated', {
    slotId: slot.id,
    change,
    ...(change === 'deleted' ? {} : { slot })
  });
}

// Only that student, plus all staff
function appointmentCreated({ appointmentId, slotId, studentId, status }) {
  send([ROOMS.user(studentId), ROOMS.staff], 'appointment:created', { appointmentId, slotId, status });
}

function appointmentUpdated({ appointmentId, slotId, studentId, status, previousStatus }) {
  send([ROOMS.user(studentId), ROOMS.staff], 'appointment:updated',
    { appointmentId, slotId, status, previousStatus });
}

module.exports = { init, slotTaken, slotReleased, slotChanged, appointmentCreated, appointmentUpdated };