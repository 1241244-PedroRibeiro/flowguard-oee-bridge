import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { parseAlert, isUuid } from '../../src/domain/events';
import { verifySignature, secureEqual } from '../../src/domain/security';
import { correlate, AmbiguousShiftError } from '../../src/domain/correlation';
import { retryDelay, MAX_ATTEMPTS } from '../../src/domain/retry';

const id = '11111111-1111-4111-8111-111111111111';
const alert = { alertId: id, sensorId: id, lineId: id, readingId: id, severity: 'WARNING', message: 'High vibration', triggeredAt: '2026-12-16T10:00:00Z' };
test('validates source payload and rejects missing or invalid fields', () => {
  assert.deepEqual(parseAlert(alert), alert);
  assert.throws(() => parseAlert({ ...alert, severity: 'INFO' }));
  assert.throws(() => parseAlert({ ...alert, triggeredAt: 'yesterday' }));
  assert.throws(() => parseAlert({ ...alert, lineId: 'invalid' }));
  assert.equal(isUuid(id), true);
});
test('verifies exact bytes and rejects malformed signatures', () => {
  const raw = Buffer.from(JSON.stringify(alert));
  const signature = 'sha256=' + createHmac('sha256', 'secret').update(raw).digest('hex');
  assert.equal(verifySignature(raw, signature, 'secret'), true);
  assert.equal(verifySignature(Buffer.from(raw + ' '), signature, 'secret'), false);
  assert.equal(verifySignature(raw, 'sha256=bad', 'secret'), false);
  assert.equal(secureEqual('a', 'longer'), false);
});
test('correlates half-open intervals and rejects ambiguous shifts', () => {
  const shift = { id, machineCode: 'M-01', window: { start: '2026-12-16T10:00:00Z', end: '2026-12-16T12:00:00Z' }, availability: 0.9, performance: 0.8, quality: 1, oee: 0.72 };
  assert.equal(correlate(alert.triggeredAt, 'M-01', [shift])?.id, id);
  assert.equal(correlate(shift.window.end, 'M-01', [shift]), null);
  assert.equal(correlate(alert.triggeredAt, 'M-02', [shift]), null);
  assert.throws(() => correlate(alert.triggeredAt, 'M-01', [shift, shift]), AmbiguousShiftError);
});
test('retries are bounded', () => {
  assert.equal(retryDelay(1), 30);
  assert.equal(retryDelay(2), 60);
  assert.equal(retryDelay(MAX_ATTEMPTS), null);
  assert.ok(retryDelay(MAX_ATTEMPTS - 1)! <= 3600);
});
