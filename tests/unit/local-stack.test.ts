import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(__filename);
const { createSettings } = require('../../scripts/local-factory-settings.cjs');

test('local factory settings use separate private secrets and a stable portal account', () => {
  const first = createSettings();
  const second = createSettings();
  assert.match(first.BRIDGE_WEBHOOK_SECRET, /^[a-f0-9]{64}$/);
  assert.notEqual(first.BRIDGE_WEBHOOK_SECRET, first.FLOWGUARD_JWT_SECRET);
  assert.notEqual(first.OEE_PASSWORD, second.OEE_PASSWORD);
  assert.ok(first.OEE_PASSWORD.length >= 12);
  assert.ok(first.OEE_EMAIL.includes('@'));
});
