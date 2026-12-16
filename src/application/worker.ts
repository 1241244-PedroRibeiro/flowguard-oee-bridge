import { AmbiguousShiftError, correlate } from '../domain/correlation';
import { retryDelay } from '../domain/retry';
import { Claim, InboxStore, OeeReader, UpstreamError } from './ports';

export class CorrelationWorker {
  constructor(private readonly store: Pick<InboxStore, 'complete' | 'fail'>,
    private readonly oee: OeeReader, private readonly mappings: ReadonlyMap<string, string>) {}

  async process(claim: Claim): Promise<void> {
    const { id, token, alert, attempts } = claim;
    const machineCode = this.mappings.get(alert.lineId.toLowerCase());
    const fail = async (reason: string, retryable: boolean) => {
      const delay = retryable ? retryDelay(attempts) : null;
      await this.store.fail(id, token, delay === null ? 'BLOCKED' : 'RETRY', reason, delay ?? 0);
    };
    if (!machineCode) { await fail('No mapping for FlowGuard line', false); return; }
    let shifts;
    try {
      const t = Date.parse(alert.triggeredAt);
      // The OEE API returns shifts fully contained in the requested interval.
      const range = 48 * 60 * 60 * 1000;
      shifts = await this.oee.shifts(machineCode, new Date(t - range).toISOString(), new Date(t + range).toISOString());
    } catch (error) {
      await fail(error instanceof UpstreamError ? error.message : 'OEE request failed',
        !(error instanceof UpstreamError) || error.retryable);
      return;
    }
    let shift;
    try { shift = correlate(alert.triggeredAt, machineCode, shifts); }
    catch (error) {
      if (!(error instanceof AmbiguousShiftError)) throw error;
      await fail(error.message, false); return;
    }
    if (!shift) { await fail('No active shift contains the alert time', true); return; }
    await this.store.complete(id, token, { machineCode, shift });
  }
}
