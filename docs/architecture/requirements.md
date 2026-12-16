# Bridge requirements

## Scope

The Bridge correlates FlowGuard anomaly alerts with the active OEE-Sentinel shift containing the alert time. It preserves the original event and exposes correlation results for operators and downstream dashboards. Each deployment serves one company. The source systems remain independently available.

## Acceptance criteria

| ID | Requirement |
|---|---|
| BR-01 | Accept POST /api/v1/events/flowguard with the exact FlowGuard HMAC-SHA256 signature and event ID headers. Reject invalid signatures and malformed payloads. |
| BR-02 | Persist an event before acknowledging it. Repeated IDs with identical bytes are acknowledged without creating another event. Conflicting bytes return 409. |
| BR-03 | Map a FlowGuard line UUID to an OEE machine code using an explicit deployment configuration. Unknown mappings are retained for review. |
| BR-04 | Read OEE shifts through its authenticated API and correlate using UTC half-open intervals [start, end). Never infer downtime or production quantities from an alert. |
| BR-05 | Retry missing shifts and transient upstream failures with bounded backoff. Retain exhausted or permanent failures for manual retry. |
| BR-06 | Provide authenticated event lookup, paginated listing and manual retry. Keep health checks free of secrets. |
| BR-07 | Use durable worker leases and conditional updates to prevent stale workers from overwriting newer results. Support process restarts and multiple workers. |
| BR-08 | Provide automated unit, HTTP and PostgreSQL integration tests, Bruno workflows, deployment configuration and operational guidance. |

## Boundaries

The Bridge does not control machinery, calculate OEE, create production logs or authenticate users of either source application. Correlation is temporal evidence and does not establish causality. A shift may later be superseded; retry a correlation to refresh the snapshot. Source systems retain ownership of their data.

## Acceptance scenarios

- A valid signed alert is stored once and linked to its matching shift.
- A duplicate is safe even if the first response was lost.
- An alert arriving before shift ingestion waits and is retried.
- An unknown line, inaccessible upstream or ambiguous shift remains visible to operators.
- An expired lease can be reclaimed after a crash. A stale completion is ignored.
