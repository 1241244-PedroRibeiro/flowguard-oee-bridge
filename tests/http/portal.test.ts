import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import request from 'supertest';
import { createPortalRouter } from '../../src/adapters/portal';

const origin = 'https://portal.example.test';
function setup() {
  const app = express();
  const sources = { sensors: async () => ({sensors:[], readings:[]}), act: async () => 204,
    authenticate: async () => 'private-token',
    machines: async () => [{ code: 'M-01', name: 'Press' }],
    shifts: async () => [],
    flowguard: async () => ({ lines: [{ id: 'line-a', name: 'A' }, { id: 'line-b', name: 'B' }],
      alerts: [{ id: 'a', lineId: 'line-a' }, { id: 'b', lineId: 'line-b' }] })
  };
  const store = { list: async () => [
    { id: 'a', alert: { lineId: 'line-a' }, status: 'CORRELATED', correlation: { machineCode: 'M-01' } },
    { id: 'stale', alert: { lineId: 'line-a' }, status: 'CORRELATED', correlation: { machineCode: 'M-02' } },
    { id: 'b', alert: { lineId: 'line-b' }, status: 'CORRELATED', correlation: { machineCode: 'M-02' } }
  ] };
  app.use('/portal', createPortalRouter({ origin, sources, store, mappings: new Map([['line-a', 'M-01'], ['line-b', 'M-02']]) }));
  return app;
}

test('portal serves browser assets', async () => {
  const app = setup();
  const page = await request(app).get('/portal/').expect(200).expect('Content-Type', /html/);
  assert.match(page.text, /login-form/);
  await request(app).get('/portal/app.js').expect(200);
  await request(app).get('/portal/styles.css').expect(200);
});

test('portal requires a session and same-origin sign in', async () => {
  const app = setup();
  await request(app).get('/portal/api/overview').expect(401);
  await request(app).post('/portal/api/session').send({ email: 'a', password: 'b' }).expect(403);
  const login = await request(app).post('/portal/api/session').set('Origin', origin).send({ email: 'a', password: 'b' }).expect(204);
  assert.match(login.headers['set-cookie'][0], /HttpOnly/);
  assert.match(login.headers['set-cookie'][0], /Secure/);
});

test('portal limits all data to authorized machines', async () => {
  const app = setup();
  const login = await request(app).post('/portal/api/session').set('Origin', origin).send({ email: 'a', password: 'b' }).expect(204);
  const cookie = login.headers['set-cookie'][0].split(';')[0];
  const result = await request(app).get('/portal/api/overview').set('Cookie', cookie).expect(200);
  assert.deepEqual(result.body.lines.map((l: { id: string }) => l.id), ['line-a']);
  assert.deepEqual(result.body.alerts.map((l: { id: string }) => l.id), ['a']);
  assert.deepEqual(result.body.events.map((l: { id: string }) => l.id), ['a']);
  assert.doesNotMatch(JSON.stringify(result.body), /private-token/);
  await request(app).get('/portal/api/machines/M-02').set('Cookie', cookie).expect(404);
  await request(app).delete('/portal/api/session').set('Origin', origin).set('Cookie', cookie).expect(204);
  await request(app).get('/portal/api/overview').set('Cookie', cookie).expect(401);
});

test('sensor reads and alert actions require authorized lines and personal authentication', async () => {
  const app = setup();
  const login = await request(app).post('/portal/api/session').set('Origin', origin).send({email:'a',password:'b'});
  const cookie = login.headers['set-cookie'][0].split(';')[0];
  await request(app).get('/portal/api/lines/line-a/sensors').expect(401);
  await request(app).get('/portal/api/lines/line-b/sensors').set('Cookie',cookie).expect(404);
  await request(app).get('/portal/api/lines/line-a/sensors').set('Cookie',cookie).expect(200);
  const body = {action:'acknowledge',email:'user@test.local',password:'personal',diagnosticNote:'checked'};
  for (const [id,status] of [['a',204],['b',404]] as const)
    await request(app).post('/portal/api/alerts/'+id).set('Cookie',cookie).set('Origin',origin).send(body).expect(status);
  await request(app).post('/portal/api/alerts/a').set('Cookie',cookie).send(body).expect(403);
});

