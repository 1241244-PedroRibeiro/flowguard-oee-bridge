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

## Factory portal

BR-09: Provide a responsive browser portal in Portuguese for machine status, alerts, OEE shifts and correlations. Authenticate users against OEE-Sentinel and restrict results to machines returned by its authorized machine API. FlowGuard data is fetched server-side using a dedicated read account and filtered by the configured line mapping. Show unavailable sources explicitly. Do not expose service credentials or control equipment. Sessions expire and state-changing session requests require the configured portal origin.

BR-10: Provide a single Windows entry point for the local factory stack. Start FlowGuard, OEE-Sentinel, Bridge and their isolated databases together, retain data across restarts, wait for the real source APIs before opening the portal, and report actionable failures. Local seed credentials and mappings are development-only.

## Boundaries

The Bridge does not control machinery, calculate OEE, create production logs or issue identity tokens for either source application. It delegates authentication to the source APIs and creates its own portal session. Correlation is temporal evidence and does not establish causality. A shift may later be superseded; retry a correlation to refresh the snapshot. Source systems retain ownership of their data.

## Acceptance scenarios

- A valid signed alert is stored once and linked to its matching shift.
- A duplicate is safe even if the first response was lost.
- An alert arriving before shift ingestion waits and is retried.
- Technical support can inspect unknown lines, inaccessible sources and ambiguous shifts via the operations API. Unmapped lines are excluded from the scoped portal.
- An expired lease can be reclaimed after a crash. A stale completion is ignored.

## Telemetry and maintenance

BR-11: Show scoped sensor readings, moving averages, current limits, alert history and shift charts. Allow explicit acknowledgement and resolution with personal FlowGuard authentication and source role enforcement. No equipment commands.

BR-12: Estimate remaining time to an engineering-defined end-of-life criterion per mapped sensor. Require an explicit component, unit, increasing degradation limit, observation start, minimum span, maximum gap and horizon. Never substitute alarm thresholds. Suppress stale, sparse, inconsistent or unstable estimates. Display evidence and limitations in Portuguese.
