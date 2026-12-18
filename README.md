# FlowGuard OEE Bridge

A durable integration service connecting FlowGuard anomaly alerts to OEE-Sentinel shift analytics. Each company runs its own Bridge and database.

## Manuais em português

Abra os ficheiros HTML no navegador. Funcionam sem servidor e permitem imprimir. Para atualizar, edite o Markdown correspondente e execute `python docs/manuais/gerar.py` com Pandoc e Graphviz instalados.

- [Operação e passagem de turno](docs/manuais/operacao.md) · [HTML para clientes](docs/manuais/operacao.html)
- [Instalação, calibração e recuperação](docs/manuais/administracao.md) · [HTML técnico](docs/manuais/administracao.html)
- [Decisões, integração e aceitação](docs/manuais/engenharia.md) · [HTML de engenharia](docs/manuais/engenharia.html)

## Abrir o centro de operações no Windows

Fazer duplo clique em `Abrir-Portal-Fabrica.cmd`. O lançador inicia os três serviços e as bases locais, prepara dados de exemplo e abre o portal quando as APIs estiverem disponíveis. Requer Docker Desktop, Node.js e os projetos `flow-guard-engine` e `oee-sentinel` ao lado deste diretório. A janela apresenta os dados de acesso locais. A primeira execução pode demorar enquanto as imagens são construídas.

Esta instalação destina-se a desenvolvimento local. As bases são preservadas entre arranques. Consultar [arranque e paragem](docs/operations/arranque-local.md).

## Architecture

```mermaid
flowchart LR
  F[FlowGuard] -->|Signed alert| B[Bridge inbox]
  B --> D[(PostgreSQL)]
  D --> W[Correlation worker]
  W -->|Read shifts| O[OEE-Sentinel]
  W -->|Snapshot| D
  P[Operations API] --> D
  U[Factory operator] --> A[Bridge portal]
  A -->|Authorized telemetry and alert actions| F
  A -->|Login and scoped shifts| O
  A --> D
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

The optional [factory operations portal](docs/operations/portal.md) is available at `/portal/` when `PORTAL_ORIGIN` is configured. Run `pnpm build` and `pnpm portal:preview` for a local simulated demonstration.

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

## Integração entre repositórios

[Índice de documentação dos três projetos](docs/sync/README.md) · [FlowGuard](docs/sync/flow-guard-engine.md) · [OEE-Sentinel](docs/sync/oee-sentinel.md)
