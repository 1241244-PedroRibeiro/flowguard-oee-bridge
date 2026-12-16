# Bridge engineering guidance

Read docs/ai-context/knowledge_base_bridge.md and docs/architecture/requirements.md before changing the service. The source knowledge bases are preserved in docs/ai-context/references/.

Keep domain rules independent of HTTP and PostgreSQL. Application services depend on ports. Adapters implement those ports. Update requirements, diagrams and contracts before changing behavior. Add tests for the acceptance criteria before implementation.

Preserve signed bytes, durable deduplication and lease ownership. Never infer production facts from an alert. Keep secrets out of source control. Run pnpm typecheck, pnpm build and pnpm test. Run PostgreSQL and Bruno tests against a disposable database when changing integration behavior.
