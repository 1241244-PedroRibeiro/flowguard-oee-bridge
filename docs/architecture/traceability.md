# Requirement traceability

| Requirement | Implementation | Verification |
|---|---|---|
| BR-01 | HTTP adapter, domain security and event validation | HTTP and domain tests, Bruno signed and invalid requests |
| BR-02 | PostgreSQL inbox unique ID and digest | PostgreSQL deduplication test, Bruno duplicate |
| BR-03 | Configuration mapping and correlation worker | Worker tests for missing mappings |
| BR-04 | OEE HTTP adapter and half-open interval matching | Domain tests and PostgreSQL workflow with a local OEE stub |
| BR-05 | Retry policy and worker failure classification | Retry and worker unit tests |
| BR-06 | Operations HTTP routes and key validation | HTTP tests and Bruno lookup, list and retry |
| BR-07 | PostgreSQL atomic claim and token-guarded completion | Concurrent claim and stale lease integration test |
| BR-08 | CI, Compose, operations guide and Bruno | Build, typecheck, unit, HTTP, PostgreSQL and Bruno suites |
| BR-09 | Portal router, session and OEE scope | tests/http/portal.test.ts and A02, A11 |
| BR-10 | compose.factory-local.yml and local launcher | tests/unit/local-stack.test.ts covers settings only. A01 and A03 require live services. |
| BR-11 | Portal sensors, charts and personal actions | HTTP scope tests plus A07 and A08 for real roles and displays |
| BR-12 | src/domain/life.ts and sensor response | tests/unit/life.test.ts plus A09 and independent calibration |

See [acceptance procedures](../manuais/engenharia.md).

A real FlowGuard-to-Bridge-to-OEE staging exercise remains a deployment acceptance step. The automated workflow uses a local OEE stub.
