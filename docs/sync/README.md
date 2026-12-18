# Documentação integrada · 18 de dezembro de 2026

A documentação transversal reside no Bridge. Os guias seguintes também fazem parte das propostas de atualização dos repositórios de origem. As ligações a documentos externos pressupõem os três repositórios lado a lado no disco.

| Projeto | Guia | Versão revista | Alteração |
|---|---|---|---|
| FlowGuard | [Telemetria e entrega](flow-guard-engine.md) | fef36d1 | [13 ficheiros no patch](flow-guard-engine.patch) |
| OEE-Sentinel | [Produção e identidade](oee-sentinel.md) | ae407a9 | [15 ficheiros no patch](oee-sentinel.patch) |
| Bridge | [Engenharia e aceitação](../manuais/engenharia.md) | Árvore de trabalho | [Contrato atual](../api/openapi.yaml) |

## O que foi revisto

- FlowGuard — cadastro, janela de avaliação, alertas, entrega assinada, métricas públicas e separação da projeção de vida útil. O endpoint recetor pertence ao Bridge.
- OEE — login JWT, âmbito por máquina, rotas administrativas, PDF, Pareto, métricas, listas de máquinas e turnos, campos de produção e diferença entre o portal e a interface Blazor.
- Bridge — [requisitos](../architecture/requirements.md), [decisões](../architecture/decisions.md), [rastreabilidade](../architecture/traceability.md), [arquitetura](../architecture/architecture.md), [implantação](../architecture/data-and-deployment.md), [operação](../manuais/operacao.md) e [administração](../manuais/administracao.md).

Os ADR originais, relatórios históricos, amostras e cópias de referência conservam o contexto da respetiva edição. As decisões FG-I e OEE-I são complementos de integração, sem renumeração dos ADR. Para execução use os guias atuais e valide os contratos contra os serviços instalados.

## Aplicação pelos responsáveis dos repositórios

Na raiz do Bridge, com os dois repositórios vizinhos, confirme que os ficheiros afetados não têm alterações locais incompatíveis. Execute primeiro as duas verificações. Se alguma falhar, interrompa e reveja as diferenças. Os comandos seguintes alteram apenas a árvore de trabalho, sem commit nem publicação.

```powershell
git -C ../flow-guard-engine apply --check ../flowguard-oee-bridge/docs/sync/flow-guard-engine.patch
git -C ../oee-sentinel apply --check ../flowguard-oee-bridge/docs/sync/oee-sentinel.patch
git -C ../flow-guard-engine apply ../flowguard-oee-bridge/docs/sync/flow-guard-engine.patch
git -C ../oee-sentinel apply ../flowguard-oee-bridge/docs/sync/oee-sentinel.patch
```

Reveja git status em cada projeto, incluindo o novo docs/integracao-bridge.md. Para reverter antes de outras edições, valide git apply --reverse --check e use git apply --reverse com o mesmo ficheiro. O ensaio de aplicação, a leitura do YAML e a resolução de referências não substituem a validação de cada resposta HTTP no ambiente instalado.
