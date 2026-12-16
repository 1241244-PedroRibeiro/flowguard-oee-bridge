# Data and deployment

## Data model

```mermaid
erDiagram
  BRIDGE_EVENTS {
    uuid id PK
    text payload_hash
    jsonb alert
    text status
    int attempts
    jsonb correlation
    text error
    uuid lease_token
    timestamptz lease_until
    timestamptz next_attempt_at
    timestamptz received_at
    timestamptz updated_at
  }
  BRIDGE_MIGRATIONS {
    text name PK
    text checksum
  }
```

The event ID is the FlowGuard outbox ID. The hash identifies the exact signed bytes. The alert retains source identifiers. A correlation contains the mapped machine code and the selected shift snapshot. Lease fields are populated only while a worker owns the event. Migrations are checksum verified and serialized with a PostgreSQL advisory lock.

## Company deployment

```mermaid
flowchart TB
  subgraph Company
    F[FlowGuard] -->|HTTPS signed webhook| I[TLS ingress]
    I --> B[Bridge instance]
    B --> D[(Private Bridge PostgreSQL)]
    B -->|HTTPS bearer token| O[OEE-Sentinel]
    M[Monitoring] -->|Operations key| I
    P[Operator] -->|Operations key| I
  end
```

Repeat the deployment with separate credentials, databases, mappings and network rules for each company. The ingress should allow the FlowGuard sender to reach the webhook and restrict the operations API and metrics to authorized networks. Use a dedicated OEE account with access to all mapped machines. OEE's current engineer role also permits management operations, so limit network egress to the required OEE login and shift endpoints.

## Recovery sequence

```mermaid
sequenceDiagram
  participant W as Worker A
  participant D as PostgreSQL
  participant V as Worker B
  W->>D: Claim with token A and 60 s lease
  W->>W: Process interrupted
  V->>D: Reclaim expired lease with token B
  W->>D: Late completion with token A
  D-->>W: No rows updated
  V->>D: Complete with token B
  D-->>V: Snapshot saved
```

The claim is atomic and uses SKIP LOCKED. External requests run outside database transactions. A worker that loses its lease cannot change the event. A restart can repeat read requests safely.
