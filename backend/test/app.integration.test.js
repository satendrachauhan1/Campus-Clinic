const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../src/app');

test('health endpoint reports that the API is running', async () => {
  const response = await request(app).get('/api/health');

  assert.equal(response.status, 200);
  assert.equal(response.body.success, true);
  assert.equal(response.body.message, 'Campus Clinic REST API is running smoothly');
});

test('unknown API routes return a JSON 404 response', async () => {
  const response = await request(app).get('/api/does-not-exist');

  assert.equal(response.status, 404);
  assert.equal(response.body.success, false);
  assert.match(response.body.message, /Route Not Found/);
});

test('allows the IPv4 loopback frontend origin for development requests', async () => {
  const response = await request(app)
    .options('/api/doctors')
    .set('Origin', 'http://127.0.0.1:5173')
    .set('Access-Control-Request-Method', 'GET');

  assert.equal(response.status, 204);
  assert.equal(response.headers['access-control-allow-origin'], 'http://127.0.0.1:5173');
  assert.equal(response.headers['access-control-allow-credentials'], 'true');
});
