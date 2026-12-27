
const path = require('node:path');
const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const mongoose = require('mongoose');

const pinoHttp = require('pino-http');
const logger = require('./utils/logger');

const { redis } = require('./config/redis');
const { correlationMiddleware } = require('./middleware/correlation');

const { requireJson, notFound, errorHandler } = require('./middleware/http');
const cache = require('./services/cache.service');

async function createApp() {
  const app = express();

  app.disable('x-powered-by');

  app.use(cors({
    origin: process.env.CLIENT_ORIGIN || 'http://localhost:3001',
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-correlation-id'],
  }));

  // Correlation ID must be established before HTTP logging.
  app.use(correlationMiddleware);

  // Automatic structured HTTP request logging.
  app.use(pinoHttp({
    logger,
    customProps: (req) => ({
      correlationId: req.headers['x-correlation-id']
    })
  }));

  app.use(express.json());
  app.use(cookieParser());
  app.use(express.static(path.join(__dirname, '..', 'public')));

  // Existing health endpoint.
  app.get('/health', (req, res) => {
    res.json({
      status: 'ok',
      uptimeSec: Math.round(process.uptime()),
      cache: cache.stats()
    });
  });

  // Final-term health endpoint.
  app.get('/api/health', (req, res) => {
    const mongoConnected = mongoose.connection.readyState === 1;
    const redisConnected = redis.status === 'ready';
    const healthy = mongoConnected && redisConnected;

    res.status(healthy ? 200 : 503).json({
      status: healthy ? 'healthy' : 'unhealthy',
      uptimeSec: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
      dependencies: {
        mongodb: mongoConnected ? 'connected' : 'disconnected',
        redis: redisConnected ? 'connected' : 'disconnected'
      }
    });
  });

  app.use('/api/v1', requireJson, require('./routes/v1'));

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

module.exports = createApp;

