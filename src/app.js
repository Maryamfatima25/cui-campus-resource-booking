const path = require('node:path');
const express = require('express');
const cookieParser = require('cookie-parser');
const { requireJson, notFound, errorHandler } = require('./middleware/http');
const cache = require('./services/cache.service');

async function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json());
  app.use(cookieParser());
  app.use(express.static(path.join(__dirname, '..', 'public'))); // demo page

  app.get('/health', (req, res) => {
    res.json({ status: 'ok', uptimeSec: Math.round(process.uptime()), cache: cache.stats() });
  });

  app.use('/api/v1', requireJson, require('./routes/v1'));

  app.use(notFound);      // after all routes
  app.use(errorHandler);  // always last
  return app;
}

module.exports = createApp;