# FlowGuard no portal de operações

## Responsabilidade e fronteiras

O FlowGuard é a origem dos estados das linhas, leituras, limites, alertas e ações de manutenção. O Bridge apresenta estes dados junto dos turnos do OEE-Sentinel. O estado FAULT_HALTED é um registo lógico da linha. Não comprova uma paragem física nem substitui um circuito de segurança.

```mermaid
flowchart TB
  S[Sensor] --> V[Validar unidade e atividade]
  V --> J[Janela e média móvel]
  J --> T[Transação PostgreSQL]
  T --> R[Leitura bruta e estatísticas]
  T -->|Limiar atingido| A[Alerta e fila de saída]
  A -->|POST assinado| B[Bridge]
  B -->|Consultas e ações pessoais| F[API FlowGuard]
  F --> T
```

## Configurar uma linha

1. Crie o setor e a linha. Guarde o UUID da linha e o código operacional. Associe o sensor pelo número de série e tipo. Configure uma unidade consistente, limite de aviso inferior ao crítico e dimensão da janela.
2. Confirme com a produção a máquina OEE correspondente. No Bridge registe UUID da linha e código OEE em mappings.json. Recarregue a configuração do Bridge. Não use o número de série como chave da linha.
3. Configure WEBHOOK_URL com a origem HTTPS do Bridge seguida de /api/v1/events/flowguard. Guarde o mesmo segredo em WEBHOOK_SECRET do emissor e FLOWGUARD_WEBHOOK_SECRET do recetor. A chave de operações do Bridge é independente.
4. Configure no Bridge FLOWGUARD_BASE_URL, FLOWGUARD_EMAIL e FLOWGUARD_PASSWORD para consultas. A conta deve poder listar linhas, sensores, leituras e alertas. Restrinja as rotas técnicas. O perfil OPERATOR também permite reconhecer ocorrências.
5. Na área FlowGuard do portal selecione a máquina e o sensor. Confira hora UTC, unidade e média. As últimas 100 leituras estão ordenadas no gráfico por amostra. Os limites apresentados correspondem à configuração atual.

## Decisões de integração

| Decisão | Razão | Consequência |
|---|---|---|
| FG-I01 · Guardar alerta e mensagem na mesma transação | Uma falha de rede não deve perder a ocorrência | Monitorizar a fila e reconciliar entregas falhadas |
| FG-I02 · Preservar o valor bruto | Permitir auditoria quando o filtro altera a janela | A média processada pode diferir da média simples das leituras |
| FG-I03 · Autorizar ações na origem | Atribuir a intervenção ao utilizador | A conta de leitura não substitui a identidade pessoal |
| FG-I04 · Calcular a projeção no Bridge | Separar condição e previsão por componente | O limite crítico não define automaticamente o fim de vida |

## Fluxo e testes de aceitação

O motor compara a média com os limites. Para vibração e contagem ótica, após quatro amostras pode substituir um desvio isolado pela mediana anterior na avaliação. Uma segunda alteração consecutiva no mesmo sentido pode ser aceite como persistente. O valor bruto mantém-se armazenado. Em várias réplicas garanta afinidade por sensor.

| Prova | Execução em ensaio | Evidência |
|---|---|---|
| FG-I01 | Enviar telemetria autorizada que origine um alerta | Mesmo ID de entrega na outbox e no Bridge. O ID do alerta é distinto. |
| FG-I02 | Comparar leitura bruta, média e mediana com a janela de ensaio | Número de amostras e unidade corretos |
| FG-I03 | Reconhecer com nota e tentar resolver como operador | Reconhecimento aceite, resolução recusada. Engenheiro ou administrador pode resolver. |
| FG-I04 | Consultar um sensor sem perfil RUL | O portal explica a ausência de estimativa |

O envio usa JSON com alertId, sensorId, lineId, readingId, severity, message e triggeredAt. X-FlowGuard-Event-Id identifica a entrega. X-FlowGuard-Signature transporta sha256= seguido do HMAC hexadecimal dos bytes enviados. HTTP 202 significa nova receção durável. HTTP 200 pode representar duplicado. Confirme CORRELATED separadamente no Bridge.

Sem URL a fila permanece pendente. Erros de rede, 429 e 5xx admitem até cinco tentativas. Investigue FAILED antes de reenviar pelo percurso assinado original. Evite editar a fila manualmente. A consulta técnica seguinte é de leitura.

```sql
SELECT delivery_status, count(*) AS total, min(created_at) AS oldest
FROM outbox_webhook_events GROUP BY delivery_status;
```

Consulte [produção](../../../flow-guard-engine/docs/operations/production.md), [API](../../../flow-guard-engine/docs/api/openapi.yaml) e [critérios de entrega](../../../flow-guard-engine/docs/architectural/roadmap-delivery.md). Para o ensaio conjunto use o manual de engenharia do Bridge, provas A03, A04, A07 e A10.
