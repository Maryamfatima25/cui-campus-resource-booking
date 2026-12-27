const pino = require('pino');

const logger = pino({
  level: process.env.LOG_LEVEL || 'info',

  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'res.headers["set-cookie"]',
      'password',
      'body.password',
      'accessToken',
      'refreshToken'
    ],
    censor: '[REDACTED]'
  },

  timestamp: pino.stdTimeFunctions.isoTime
});

module.exports = logger;
