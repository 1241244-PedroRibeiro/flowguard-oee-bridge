import test from 'node:test';
import assert from 'node:assert/strict';
import { formatMetrics } from '../../src/domain/metrics';

test('exports bounded status labels and queue age in Prometheus format', () => {
  const output = formatMetrics({ counts: { PENDING: 1, PROCESSING: 0, RETRY: 2, CORRELATED: 3, BLOCKED: 4 }, oldestPendingSeconds: 42 });
  assert.match(output, /bridge_events\{status="BLOCKED"\} 4\n/);
  assert.match(output, /bridge_oldest_pending_seconds 42\n/);
  assert.ok(output.endsWith('\n'));
});
