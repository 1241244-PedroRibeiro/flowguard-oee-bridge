import test from 'node:test';
import assert from 'node:assert/strict';

const { profiles, renderProfile, validateProfile } = require('../../scripts/prepare-deployments.cjs');

test('prepares five distinct deployments across the requested targets', () => {
  assert.equal(profiles.length, 5);
  assert.deepEqual(profiles.map((p: { target: string }) => p.target), ['local', 'local', 'cloud', 'cloud', 'server']);
  assert.equal(new Set(profiles.map((p: { port: number }) => p.port)).size, 5);
});

test('preflight rejects placeholders and empty mappings', () => {
  const { env, mappings } = renderProfile(profiles[0]);
  assert.ok(validateProfile(env, mappings).length > 0);
});

test('preflight accepts configured private profile and rejects insecure OEE origin', () => {
  const { env } = renderProfile(profiles[0]);
  const configured = env.replace(/OEE_BASE_URL=.*/, 'OEE_BASE_URL=https://oee.example.com')
    .replace(/OEE_EMAIL=.*/, 'OEE_EMAIL=bridge@example.com').replace(/OEE_PASSWORD=.*/, 'OEE_PASSWORD=private-password');
  const mappings = { '11111111-1111-4111-8111-111111111111': 'M-01' };
  assert.deepEqual(validateProfile(configured, mappings), []);
  assert.ok(validateProfile(configured.replace('https://oee', 'http://oee'), mappings).length > 0);
});

test('generates independent secrets and leaves real configuration unfilled', () => {
  const first = renderProfile(profiles[0]);
  const second = renderProfile(profiles[1]);
  const value = (text: string, key: string) => text.split('\n').find(line => line.startsWith(key + '='))!.slice(key.length + 1);
  for (const key of ['POSTGRES_PASSWORD', 'FLOWGUARD_WEBHOOK_SECRET', 'OPERATIONS_KEY']) {
    assert.match(value(first.env, key), /^[a-f0-9]{64}$/);
    assert.notEqual(value(first.env, key), value(second.env, key));
  }
  assert.notEqual(value(first.env, 'FLOWGUARD_WEBHOOK_SECRET'), value(first.env, 'OPERATIONS_KEY'));
  assert.deepEqual(first.mappings, {});
  assert.match(first.env, /OEE_PASSWORD=replace-with-/);
});
