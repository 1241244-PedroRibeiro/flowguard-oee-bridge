# Production operations

## Deployment

Deploy one Bridge and database per company. Provision a private PostgreSQL database with backups and tested restoration. Use a distinct signing secret and operations key of at least 32 random characters. Configure a dedicated OEE engineer account with access to the mapped machines. Restrict its network access to login and shift reads because the engineer role also permits management. Use HTTPS for the OEE origin and terminate TLS at a trusted ingress for the Bridge.

Copy config/mappings.example.json to config/mappings.local.json and replace the example with real FlowGuard line UUIDs and OEE machine codes. The mapping is loaded at startup. Set BRIDGE_MAPPINGS_FILE to the company-specific host file and BRIDGE_HOST_PORT to a unique loopback port when deploying multiple companies on one host. Use a distinct Compose project name and private environment file for each company. Verify identifiers against both systems.

Copy .env.production.example to .env.production and set DATABASE_URL, POSTGRES_PASSWORD, OEE_BASE_URL, OEE_EMAIL, OEE_PASSWORD, FLOWGUARD_WEBHOOK_SECRET and OPERATIONS_KEY in a private .env.production. URL-encode special characters in database credentials. The Compose database host is postgres. Keep the environment file out of Git and restrict its permissions.

Run docker compose --env-file .env.production -p COMPANY -f compose.production.yml up -d --build. The migration job runs before the service. Check /ready and configure FlowGuard WEBHOOK_URL to the Bridge /api/v1/events/flowguard endpoint with the same WEBHOOK_SECRET as FLOWGUARD_WEBHOOK_SECRET. Limit access to the operations API at the ingress.

## Recovery

GET /api/v1/events?limit=50&offset=0 with X-Operations-Key lists recent events. GET /api/v1/events/{id} returns the source alert and correlation snapshot. BLOCKED indicates an unknown mapping, permanent upstream error, ambiguous shift or exhausted retries. Correct the cause and POST /api/v1/events/{id}/retry. Restart after changing mappings. An active lease returns 409. Retry a correlated event after a shift is superseded.

The worker retries missing shifts and transient errors up to 48 attempts, starting at 30 seconds and capped at one hour. Scrape /metrics with X-Operations-Key. Alert on bridge_events with status BLOCKED, growing bridge_oldest_pending_seconds and failed readiness. Metrics use fixed status labels. FlowGuard may exhaust its own delivery retries during an outage. Inspect its outbox and arrange replay of failed events through the original signed delivery path. Retain the Bridge database and its event IDs for deduplication.

## Verification

Run pnpm typecheck and pnpm test for type checking and unit and HTTP tests. Run pnpm test:bruno with BRIDGE_TEST_DATABASE_URL for the isolated Bruno workflow. Set BRIDGE_TEST_DATABASE_URL to a disposable PostgreSQL server with schema creation permissions and run pnpm test:postgres. Test real signed delivery and OEE authentication in a staging environment before enabling production traffic. The Bruno collection requires an isolated test deployment.

Back up the inbox and mapping configuration. Establish retention and access controls for event messages according to company policy. Correlation is temporal evidence and does not prove a causal relationship.
