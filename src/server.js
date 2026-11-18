require('dotenv').config({ quiet: true });

const missing = ['MONGO_URI', 'JWT_ACCESS_SECRET'].filter(k => !process.env[k]);
if (missing.length) {
  console.error(`Missing environment variables: ${missing.join(', ')}`);
  process.exit(1);
}

const http = require('node:http');
const connectDB = require('./config/db');   // load FIRST (sets the JSON rules)
const models = require('./models');
const createApp = require('./app');
const realtime = require('./realtime');

async function start() {
  await connectDB(process.env.MONGO_URI);
  await Promise.all(Object.values(models).map(m => m.init())); // build indexes
  console.log('Indexes ready');

  const app = await createApp();
  const server = http.createServer(app);
  realtime.init(server);

  const port = process.env.PORT || 3000;
  server.listen(port, () => console.log(`Clinic API on http://localhost:${port} (live events on)`));
}

start().catch(err => { console.error('Startup failed:', err.message); process.exit(1); });