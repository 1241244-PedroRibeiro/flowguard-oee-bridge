# FlowGuard OEE Bridge

A durable integration service connecting FlowGuard anomaly alerts to OEE-Sentinel shift analytics. Each company runs its own Bridge and database.

## Architecture

```mermaid
flowchart LR
  F[FlowGuard] -->|Signed alert| B[Bridge inbox]
  B --> D[(PostgreSQL)]
  D --> W[Correlation worker]
  W -->|Read shifts| O[OEE-Sentinel]
  W -->|Snapshot| D
  P[Operations API] --> D
```

The Bridge preserves source alerts and matches their timestamps to active shifts using explicit line-to-machine mappings. Correlation does not establish causality or create downtime.

## Local development

Install Node.js 24 and pnpm 11.25.0. Start PostgreSQL with `docker compose -f compose.yml up -d`. Copy `.env.example` to `.env` and configure the OEE-Sentinel origin and dedicated account. Copy `config/mappings.example.json` to `config/mappings.local.json` and update `MAPPINGS_FILE` in `.env`.

```powershell
pnpm install --frozen-lockfile
pnpm build
pnpm migrate
pnpm start
```

Check `/health` and `/ready`. Configure FlowGuard's webhook URL to `/api/v1/events/flowguard` and its signing secret to match `FLOWGUARD_WEBHOOK_SECRET`.

## Verification

Run `pnpm typecheck` and `pnpm test` for type checking and unit and HTTP tests. Run `pnpm test:postgres` with `BRIDGE_TEST_DATABASE_URL` pointing to a disposable PostgreSQL server with schema creation permissions. The test creates and removes its own schema.

The [Bruno collection](bruno/Bridge/) exercises the HTTP contract. Use a disposable deployment with matching local test secrets. The collection submits a fixed test event. Run pnpm test:bruno with BRIDGE_TEST_DATABASE_URL to execute it against an isolated schema. To sign the fixture for another test secret, set FLOWGUARD_WEBHOOK_SECRET and run node scripts/sign-bruno.cjs, then pass the result as the Bruno signature environment variable.

## Documentation

- [Requirements](docs/architecture/requirements.md)
- [Architecture and flow diagrams](docs/architecture/architecture.md)
- [Architecture decisions](docs/architecture/decisions.md)
- [Data and deployment diagrams](docs/architecture/data-and-deployment.md)
- [Requirement traceability](docs/architecture/traceability.md)
- [OpenAPI contract](docs/api/openapi.yaml)
- [Bridge knowledge base](docs/ai-context/knowledge_base_bridge.md)
- [Production operations](docs/operations/production.md)

The original FlowGuard and OEE-Sentinel knowledge bases are preserved in `docs/ai-context/references/`.
