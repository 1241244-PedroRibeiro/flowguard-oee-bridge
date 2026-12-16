# Architecture decisions

## ADR-001 — Modular service and durable inbox

Accepted. Use Node.js, TypeScript, Express and PostgreSQL. Separate domain, application and adapters. A unique source event ID and digest protect against duplicate delivery. A database lease permits safe worker recovery. This follows FlowGuard's transactional outbox and OEE-Sentinel's ports and adapters.

## ADR-002 — Explicit correlation

Accepted. Map line UUIDs to machine codes per deployment and match the event instant to an active shift. Preserve the source alert and shift snapshot. Do not invent downtime, quantities or causes. The OEE API remains authoritative for production facts.

## ADR-003 — Bounded recovery

Accepted. Retry missing shifts and transient errors with exponential backoff. Block permanent errors and exhausted attempts for operator review. Manual retry refreshes the snapshot. A broker would add operational overhead without a current requirement.
