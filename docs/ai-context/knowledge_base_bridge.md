# FlowGuard OEE Bridge knowledge base

## 1. Purpose

The Bridge receives signed FlowGuard anomaly events and correlates them with active OEE-Sentinel shifts. It serves one company per deployment. The source systems own telemetry and production facts.

## 2. Source references

The preserved source knowledge bases live in references/flowguard.md and references/oee-sentinel.md. FlowGuard KB §§3, 6, 16–23 describe clean boundaries, API validation and transactions. OEE-Sentinel KB §§1, 3, 8–10, 21–27 describes pure domain logic, ports, contracts and testing. Source files describe their own systems and may include historical plans. The checked-in source contracts take precedence for actual wire formats.

## 3. Architecture

See ../architecture/architecture.md for context, component, sequence and state diagrams. Domain types and correlation rules stay independent of Express and PostgreSQL. Application services use repository and OEE ports. The composition root wires adapters.

## 4. Contracts and invariants

See ../architecture/requirements.md and ../api/openapi.yaml. Verify HMAC over raw bytes before parsing. Event ID uniqueness is scoped to the deployment. Compare digests on duplicate delivery. Use UTC and half-open shift intervals. Never turn an alert into a production event or assert causality.

## 5. Reliability

Persist before acknowledgement. Claim work with a lease and update only with the matching token. Retry transient errors and missing shifts with bounded backoff. Expose blocked events for manual retry. Keep all external calls outside database transactions.

## 6. Security

Use separate secrets for webhook verification and operations access. Do not log secrets or raw authorization headers. Restrict operations endpoints and use TLS. Deploy separate databases and credentials per company.

The authenticated /metrics endpoint exposes bounded status counts and pending age.

## 7. Verification and operations

Unit tests cover signatures, validation, correlation and retry rules. HTTP tests cover authentication and idempotency behavior. PostgreSQL tests exercise persistence and leases. Bruno workflows cover the public contract. See ../operations/production.md for deployment and recovery.

## 8. Portal and source integration

See [cross-repository documentation](../sync/README.md). OEE-Sentinel authenticates users and limits machine visibility. FlowGuard supplies telemetry and enforces personal alert actions. A separate technical key authorizes event recovery. Component estimates require a site-specific profile and valid sensor history. Historical source material is preserved in references. Current integration decisions and acceptance procedures are in the engineering manual.
