import { createHash } from 'node:crypto';
import { Alert } from '../domain/events';
import { InboxStore } from './ports';

export class IngestionService {
  constructor(private readonly store: Pick<InboxStore, 'accept'>) {}
  async accept(id: string, raw: Buffer, alert: Alert) {
    return this.store.accept(id, createHash('sha256').update(raw).digest('hex'), alert);
  }
}
