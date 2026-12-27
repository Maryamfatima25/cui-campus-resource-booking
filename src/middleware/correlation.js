
const { randomUUID } = require('node:crypto');
const { AsyncLocalStorage } = require('node:async_hooks');

const logger = require('../utils/logger');

const asyncLocalStorage = new AsyncLocalStorage();

function correlationMiddleware(req, res, next) {
  const incomingId = req.headers['x-correlation-id'];

  // Accept a simple, safe correlation ID or generate a new one.
  const correlationId =
    typeof incomingId === 'string' &&
    /^[a-zA-Z0-9._-]{1,100}$/.test(incomingId)
      ? incomingId
      : randomUUID();

  res.setHeader('x-correlation-id', correlationId);

  asyncLocalStorage.run({ correlationId }, () => {
    req.log = logger.child({ correlationId });
    next();
  });
}

function getCorrelationId() {
  return asyncLocalStorage.getStore()?.correlationId;
}

module.exports = {
  correlationMiddleware,
  getCorrelationId,
  asyncLocalStorage
};
