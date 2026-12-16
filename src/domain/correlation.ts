import { isTimestamp, isUuid } from './events';

export interface ShiftSnapshot {
  id: string;
  machineCode: string;
  window: { start: string; end: string };
  availability: number;
  performance: number;
  quality: number;
  oee: number;
}

export class AmbiguousShiftError extends Error {}

export function validShift(value: unknown): value is ShiftSnapshot {
  if (!value || typeof value !== 'object') return false;
  const s = value as ShiftSnapshot;
  return isUuid(s.id) && typeof s.machineCode === 'string' && !!s.window
    && isTimestamp(s.window.start) && isTimestamp(s.window.end) && Date.parse(s.window.start) < Date.parse(s.window.end)
    && [s.availability, s.performance, s.quality, s.oee].every(n => Number.isFinite(n) && n >= 0 && n <= 1);
}

export function correlate(instant: string, machineCode: string, shifts: ShiftSnapshot[]): ShiftSnapshot | null {
  const t = Date.parse(instant);
  const matches = shifts.filter(s => s.machineCode.toUpperCase() === machineCode.toUpperCase()
    && Date.parse(s.window.start) <= t && t < Date.parse(s.window.end));
  if (matches.length > 1) throw new AmbiguousShiftError('Multiple active shifts contain the alert');
  return matches[0] ?? null;
}
