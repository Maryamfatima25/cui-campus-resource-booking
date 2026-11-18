const crypto = require('node:crypto');
const { redis } = require('../config/redis');

const VERSION_KEY = 'slots:version';
const TTL_SEC = 60;
const counters = { hits: 0, misses: 0, bypassed: 0 };

// Read the version BEFORE touching the database (see "Good to know")
async function currentVersion() {
  try {
    return (await redis.get(VERSION_KEY)) || '0';
  } catch {
    return null; // Redis is down
  }
}

// Look in the cache first; on a miss run `loader` (the real database work)
async function remember(kind, parts, loader) {
  const version = await currentVersion();
  if (version === null) { counters.bypassed++; return loader(); }

  const hash = crypto.createHash('sha1').update(JSON.stringify(parts)).digest('hex');
  const key = `slots:${kind}:v${version}:${hash}`;

  try {
    const hit = await redis.get(key);
    if (hit) { counters.hits++; return JSON.parse(hit); }
  } catch { /* treat as a miss */ }

  counters.misses++;
  const value = await loader(); // if this throws (404, 400), nothing is cached
  try {
    await redis.set(key, JSON.stringify(value), 'EX', TTL_SEC);
  } catch { /* the answer is still returned */ }
  return value;
}

// One cheap command makes every old entry unreachable
async function invalidateSlots() {
  try {
    await redis.incr(VERSION_KEY);
  } catch (e) {
    console.error('cache invalidate failed:', e.message);
  }
}

function stats() {
  return { redis: redis.status, ttlSec: TTL_SEC, ...counters };
}

module.exports = { remember, invalidateSlots, stats };