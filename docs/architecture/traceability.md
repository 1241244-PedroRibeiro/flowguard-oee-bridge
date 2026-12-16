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

A real FlowGuard-to-Bridge-to-OEE staging exercise remains a deployment acceptance step. The automated workflow uses a local OEE stub.
