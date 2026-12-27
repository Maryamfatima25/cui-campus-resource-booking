require('dotenv').config();

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const mongoose = require('mongoose');

const connectDB = require('../src/config/db');
const createApp = require('../src/app');
const { redis } = require('../src/config/redis');

let app;
let studentToken;

before(async () => {
  if (!process.env.MONGO_URI || !process.env.JWT_ACCESS_SECRET) {
    throw new Error('MONGO_URI or JWT_ACCESS_SECRET is missing from environment.');
  }

  await connectDB(process.env.MONGO_URI);
  app = await createApp();

  const loginResponse = await request(app)
    .post('/api/v1/auth/login')
    .send({
      username: 'student1',
      password: 'pass1234'
    });

  assert.equal(loginResponse.status, 200, 'Demo student login should succeed');

  studentToken =
    loginResponse.body.data?.accessToken ||
    loginResponse.body.accessToken;

  assert.ok(studentToken, 'Login response should contain an access token');
});

test('GET /api/v1/slots returns 401 without authentication', async () => {
  const response = await request(app)
    .get('/api/v1/slots');

  assert.equal(response.status, 401);
});

test('GET /api/v1/slots returns 200 with a valid student token', async () => {
  const response = await request(app)
    .get('/api/v1/slots')
    .set('Authorization', `Bearer ${studentToken}`);

  assert.equal(response.status, 200);
  assert.ok(response.body.data, 'Response should contain slot data');
});

after(async () => {
  await mongoose.disconnect();
  redis.disconnect();
});
