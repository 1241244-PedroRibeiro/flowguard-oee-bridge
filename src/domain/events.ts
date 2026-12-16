export interface Alert {
  alertId: string;
  sensorId: string;
  lineId: string;
  readingId: string;
  severity: 'WARNING' | 'CRITICAL';
  message: string;
  triggeredAt: string;
}

export const isUuid = (value: unknown): value is string =>
  typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

export function isTimestamp(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,7})?(?:Z|[+-]\d\d:\d\d)$/.test(value)
    && Number.isFinite(Date.parse(value));
}

export function parseAlert(input: unknown): Alert {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Invalid alert');
  const a = input as Record<string, unknown>;
  if (!isUuid(a.alertId) || !isUuid(a.sensorId) || !isUuid(a.lineId) || !isUuid(a.readingId)
    || (a.severity !== 'WARNING' && a.severity !== 'CRITICAL') || typeof a.message !== 'string'
    || !a.message.length || a.message.length > 2048 || !isTimestamp(a.triggeredAt)) throw new Error('Invalid alert');
  return { alertId: a.alertId, sensorId: a.sensorId, lineId: a.lineId, readingId: a.readingId,
    severity: a.severity, message: a.message, triggeredAt: a.triggeredAt };
}
