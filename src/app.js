const express = require('express');
const { requireJson, notFound, errorHandler } = require('./middleware/http');

async function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json());

  app.get('/health', (req, res) => {
    res.json({ status: 'ok', uptimeSec: Math.round(process.uptime()) });
  });

  app.use('/api/v1', requireJson, require('./routes/v1'));

  app.use(notFound);      // after all routes
  app.use(errorHandler);  // always last
  return app;
}

module.exports = createApp;