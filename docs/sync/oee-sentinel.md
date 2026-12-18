# OEE-Sentinel no portal de operações

## Onde executar cada tarefa

| Tarefa | Interface | Resultado |
|---|---|---|
| Entrar, consultar produção e comparar turnos | Portal do Bridge com conta OEE | Máquinas autorizadas e indicadores |
| Importar CSV e verificar ingestão | OEE /upload e /ingestions | Linhas aceites, rejeições e turno |
| Administrar máquinas e motivos | OEE /admin/machines e /admin/downtime-reasons | Dados de referência atualizados |
| Analisar perdas e descarregar PDF | OEE /dashboard/pareto e detalhe do turno | Distribuição de paragens e relatório |
| Ver anomalias associadas | Bridge, área Correlações | Cópia do turno associada ao instante do alerta |

```mermaid
sequenceDiagram
  participant P as Produção
  participant O as OEE-Sentinel
  participant B as Bridge
  participant F as FlowGuard
  P->>O: CSV e janela UTC
  O->>O: Validar e calcular o turno
  F->>B: Alerta assinado
  B->>O: Autenticar conta técnica e consultar turnos
  O-->>B: Lista de turnos ativos
  B->>B: Selecionar o intervalo compatível
  P->>B: Entrar no portal
  B->>O: Validar conta pessoal e âmbito
  B-->>P: Resultados autorizados
```

O alerta também pode chegar primeiro. Enquanto o turno faltar, o Bridge agenda novas tentativas. Se a espera se esgotar, o suporte deve confirmar a importação e reprocessar o evento bloqueado.

## Preparação e primeira utilização

1. Instale a base, aplique as migrações e provisione o primeiro administrador segundo o [procedimento de produção](../../../oee-sentinel/docs/operations/production.md). Retire as variáveis de bootstrap após a configuração.
2. Crie uma máquina ativa. Valide ciclo ideal em segundos por peça, duração planeada em segundos, setor e motivos de paragem. Atribua cada operador à máquina correta. Restrinja a gestão de utilizadores ao administrador.
3. Configure OEE_BASE_URL no Bridge com a origem HTTPS. A conta OEE_EMAIL e OEE_PASSWORD do worker precisa de ler os turnos de todas as máquinas mapeadas. A sessão de cada operador utiliza a identidade pessoal. A sessão web Blazor é independente.
4. Importe um [ficheiro de exemplo](../../../oee-sentinel/docs/samples/sample_shift.csv) apenas em ensaio. Escolha máquina e janela de acordo com o conteúdo. Colunas obrigatórias — timestamp, machine_code, quantity, error_code. Confirme a ordenação temporal e reveja rejeições. Uma janela repetida pode produzir HTTP 409.
5. Compare a consulta da máquina com o detalhe do turno e o portal. Se o exemplo for antigo, a janela recente do portal pode excluí-lo. Use a consulta por intervalo explícito ou uma amostra de ensaio atualizada.

## Decisões e critérios de aceitação

| Referência | Fundamento | Prova |
|---|---|---|
| OEE-I01 · Identidade na origem | Aplicar as restrições de máquina na API e na interface | Um operador de A não recebe dados de B. Testar também com o URL direto. |
| OEE-I02 · Produção independente | Um alerta não determina quantidade, rejeição ou duração de paragem | Receber uma anomalia sem alterar os totais do turno |
| OEE-I03 · Turno versionado | Conservar histórico de correção | Comparar o ID do turno ativo e a cópia do Bridge após reprocessamento |
| OEE-I04 · UTC e fim exclusivo na correlação | Evitar contagem dupla na mudança de turno | Alerta no instante de transição pertence ao turno seguinte |

A disponibilidade divide o tempo operacional pelo planeado. O desempenho divide o tempo ideal para todas as peças pelo tempo operacional e fica limitado a 100%. A qualidade divide peças aprovadas pelo total. O OEE multiplica os três fatores. Com zero peças a qualidade é neutra. Com tempo operacional nulo, disponibilidade e desempenho são zero. Analise também os totais e a duração.

## Contrato de leitura e incidentes

A API emite accessToken e expiresIn no login. Envie o token Bearer nas consultas. GET /api/v1/machines devolve uma lista filtrada. GET /api/v1/machines/{code}/shifts recebe from e to em UTC e devolve uma lista de turnos contidos no intervalo. O Bridge consulta 48 horas de cada lado do alerta. O portal consulta os sete dias anteriores e um dia à frente. Uma janela de consulta demasiado estreita pode omitir o turno.

Perante 401 confirme a sessão e a origem. Perante 403 verifique atribuição e perfil. Perante 429 aguarde a renovação da janela de acesso. Se o turno estiver ausente, confirme ingestão, UTC, versão ativa e código da máquina. Um período com dois turnos compatíveis requer investigação. Nunca altere o instante do alerta para forçar uma associação.

Consulte [perfis por rota](../../../oee-sentinel/docs/api/roadmap.md), [contrato](../../../oee-sentinel/docs/api/openapi.yaml) e [requisitos](../../../oee-sentinel/docs/architecture/roadmap-requirements.md). No Bridge execute A02, A03, A05, A08 e A12 em pré-produção.
