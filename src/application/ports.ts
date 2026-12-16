import { Alert } from '../domain/events';
import { ShiftSnapshot } from '../domain/correlation';

import { Status, MetricsSnapshot } from '../domain/metrics';
export type { Status } from '../domain/metrics';
export type Acceptance = 'inserted' | 'duplicate' | 'conflict';
export interface Correlation { machineCode: string; shift: ShiftSnapshot }
export interface Claim { id: string; token: string; alert: Alert; attempts: number }
export interface EventView {
  id: string; alert: Alert; status: Status; attempts: number;
  correlation: Correlation | null; error: string | null; receivedAt: string; updatedAt: string;
}
export interface InboxStore {
  accept(id: string, hash: string, alert: Alert): Promise<Acceptance>;
  get(id: string): Promise<EventView | null>;
  list(limit: number, offset: number): Promise<EventView[]>;
  requeue(id: string): Promise<'queued' | 'missing' | 'busy'>;
  healthy(): Promise<boolean>;
  metrics(): Promise<MetricsSnapshot>;
  claim(): Promise<Claim | null>;
  complete(id: string, token: string, result: Correlation): Promise<boolean>;
  fail(id: string, token: string, status: 'RETRY' | 'BLOCKED', reason: string, delaySeconds: number): Promise<boolean>;
}
export interface OeeReader {
  shifts(machineCode: string, from: string, to: string): Promise<ShiftSnapshot[]>;
}
export class UpstreamError extends Error {
  constructor(message: string, public readonly retryable: boolean) { super(message); }
}
