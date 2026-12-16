export const statuses = ['PENDING', 'PROCESSING', 'RETRY', 'CORRELATED', 'BLOCKED'] as const;
export type Status = typeof statuses[number];
export interface MetricsSnapshot { counts: Record<Status, number>; oldestPendingSeconds: number }

export function formatMetrics(snapshot: MetricsSnapshot): string {
  return [
    '# HELP bridge_events Number of stored events by status.',
    '# TYPE bridge_events gauge',
    ...statuses.map(status => `bridge_events{status="${status}"} ${snapshot.counts[status]}`),
    '# HELP bridge_oldest_pending_seconds Age of the oldest uncorrelated active event.',
    '# TYPE bridge_oldest_pending_seconds gauge',
    'bridge_oldest_pending_seconds ' + snapshot.oldestPendingSeconds,
    ''
  ].join('\n');
}
