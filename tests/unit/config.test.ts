import test from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { loadConfig } from '../../src/config';

test('production configuration requires HTTPS and distinct private secrets', async () => {
  const values = {
    NODE_ENV: 'production', PORT: '3060', MAPPINGS_FILE: resolve('config/mappings.example.json'),
    DATABASE_URL: 'postgresql://bridge:private-password@localhost:5432/bridge',
    OEE_BASE_URL: 'https://oee.example.internal', OEE_EMAIL: 'bridge@example.internal',
    OEE_PASSWORD: 'private-password', FLOWGUARD_WEBHOOK_SECRET: 'a'.repeat(32), OPERATIONS_KEY: 'b'.repeat(32)
  };
  const previous = Object.fromEntries(Object.keys(values).map(key => [key, process.env[key]]));
  try {
    Object.assign(process.env, values);
    assert.equal((await loadConfig()).mappings.size, 1);
    process.env.OEE_BASE_URL = 'http://localhost:5278';
    await assert.rejects(loadConfig(), /HTTPS/);
    process.env.OEE_BASE_URL = values.OEE_BASE_URL;
    process.env.OPERATIONS_KEY = values.FLOWGUARD_WEBHOOK_SECRET;
    await assert.rejects(loadConfig(), /must differ/);
    process.env.OPERATIONS_KEY = 'replace-with-a-different-random-operations-secret';
    await assert.rejects(loadConfig(), /must be configured/);
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
});
