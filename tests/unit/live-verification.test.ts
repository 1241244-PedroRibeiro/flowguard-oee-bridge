import test from 'node:test';
import assert from 'node:assert/strict';

const { verifySnapshot, secureOrigin } = require('../../scripts/verify-live.cjs');
const shift = { id: '11111111-1111-4111-8111-111111111111', machineCode: 'M-01',
  window: { start: '2026-12-18T08:00:00Z', end: '2026-12-18T16:00:00Z' },
  availability: 0.9, performance: 0.8, quality: 1, oee: 0.72 };

test('live verification requires HTTPS and an origin', () => {
  assert.equal(secureOrigin('https://bridge.example.com'), 'https://bridge.example.com');
  assert.throws(() => secureOrigin('http://bridge.example.com'));
  assert.throws(() => secureOrigin('https://user:pass@bridge.example.com'));
});

test('verifies correlation against a current OEE shift', () => {
  const event = { status: 'CORRELATED', alert: { triggeredAt: '2026-12-18T10:00:00Z' },
    correlation: { machineCode: 'M-01', shift } };
  assert.equal(verifySnapshot(event, [shift]), true);
  assert.equal(verifySnapshot({ ...event, status: 'PENDING' }, [shift]), false);
  assert.equal(verifySnapshot(event, [{ ...shift, id: 'different' }]), false);
  assert.equal(verifySnapshot({ ...event, alert: { triggeredAt: shift.window.end } }, [shift]), false);
});
