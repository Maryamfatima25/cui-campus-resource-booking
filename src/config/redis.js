const Redis = require('ioredis');

const url = process.env.REDIS_URL || 'redis://localhost:6379';

// Main client, used by the cache. If Redis is down, commands FAIL FAST
// (no queueing) so the API just skips the cache instead of hanging.
const redis = new Redis(url, {
  maxRetriesPerRequest: 1,
  enableOfflineQueue: false,
  retryStrategy: times => Math.min(times * 500, 5000)
});

let warned = false;
redis.on('error', e => {
  if (!warned) {
    warned = true;
    console.warn('Redis unavailable (cache off, API still works):', e.message || e.code || 'connection error');
  }
});
redis.on('ready', () => { warned = false; console.log('Redis connected'); });

// Socket.IO's adapter needs its own two connections (publish and subscribe)
function createPubSub() {
  const opts = { enableOfflineQueue: true, maxRetriesPerRequest: null };
  const pub = redis.duplicate(opts);
  const sub = redis.duplicate(opts);
  [pub, sub].forEach(c => c.on('error', () => {})); // already reported above
  return { pub, sub };
}

module.exports = { redis, createPubSub };