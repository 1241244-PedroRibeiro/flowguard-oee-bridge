# Architecture

## System context

```mermaid
flowchart LR
  F[FlowGuard] -->|Signed anomaly webhook| B[FlowGuard OEE Bridge]
  B -->|Authenticated read API| O[OEE-Sentinel]
  P[Integration operator] -->|Authenticated query and retry| B
  B --> D[(Bridge PostgreSQL)]
```

## Containers and components

```mermaid
flowchart TB
  subgraph Bridge
    H[HTTP boundary] --> V[Signature and payload validation]
    V --> I[Ingestion service]
    I --> R[Inbox repository]
    Q[Operations API] --> R
    W[Leased worker] --> R
    W --> C[Correlation service]
    C --> M[Line mapping]
    C --> O[OEE API adapter]
  end
  R --> D[(PostgreSQL)]
  O --> S[OEE-Sentinel]
```

Domain rules are pure TypeScript. Application services depend on ports. HTTP, PostgreSQL and OEE clients are adapters. The composition root owns configuration and lifecycle. A single process hosts HTTP and the worker; PostgreSQL coordinates replicas.

## Delivery sequence

```mermaid
sequenceDiagram
  participant F as FlowGuard outbox
  participant H as Bridge HTTP
  participant D as Bridge inbox
  participant W as Worker
  participant O as OEE-Sentinel
  F->>H: POST raw JSON with HMAC and event ID
  H->>H: Verify signature and validate payload
  H->>D: Insert or compare payload hash
  D-->>H: Durable acceptance
  H-->>F: 202 accepted or 200 duplicate
  W->>D: Claim due event with lease
  W->>O: Login and read shifts for mapped machine
  O-->>W: Active shift summaries
  W->>D: Store correlation using lease token
```

## Failure and recovery

```mermaid
stateDiagram-v2
  [*] --> PENDING
  PENDING --> PROCESSING: claim
  RETRY --> PROCESSING: due
  PROCESSING --> CORRELATED: matching shift
  PROCESSING --> RETRY: temporary failure or no shift
  PROCESSING --> BLOCKED: permanent failure or exhausted attempts
  PROCESSING --> PROCESSING: expired lease reclaimed
  BLOCKED --> PENDING: operator retry
  CORRELATED --> PENDING: operator refresh
```

The HTTP acknowledgement follows a committed database insert. A unique event ID and payload digest make retries idempotent. Workers use SKIP LOCKED and a lease token. External calls run outside database transactions. A crashed worker may repeat reads safely. OEE data is a snapshot and can be refreshed manually.

## Security and isolation

Use TLS at the ingress and between services. The webhook secret is shared only with FlowGuard. The operations key is separate and grants read and retry access. OEE credentials belong to a dedicated account with machine read access. Configure one Bridge and database per company. Restrict network access and keep secrets outside source control.

## Decisions

- ADR-001 uses a modular TypeScript service and PostgreSQL for durable delivery.
- ADR-002 uses read-only temporal correlation and explicit line mappings.
- ADR-003 uses bounded retries and operator recovery instead of an external broker.
