# Architecture decisions

## ADR-001 â€” Modular service and durable inbox

Accepted. Use Node.js, TypeScript, Express and PostgreSQL. Separate domain, application and adapters. A unique source event ID and digest protect against duplicate delivery. A database lease permits safe worker recovery. This follows FlowGuard's transactional outbox and OEE-Sentinel's ports and adapters.

## ADR-002 â€” Explicit correlation

Accepted. Map line UUIDs to machine codes per deployment and match the event instant to an active shift. Preserve the source alert and shift snapshot. Do not invent downtime, quantities or causes. The OEE API remains authoritative for production facts.

## ADR-003 â€” Bounded recovery

Accepted. Retry missing shifts and transient errors with exponential backoff. Block permanent errors and exhausted attempts for operator review. Manual retry refreshes the snapshot. A broker would add operational overhead without a current requirement.

## Portal and deployment decisions

| Referência | Decisão e motivo | Consequência operacional |
|---|---|---|
| ADR-001 | Caixa de entrada PostgreSQL para resistir a entregas repetidas e reinícios | Conservar IDs e resumos durante a janela de repetição |
| ADR-002 | Mapeamento explícito e associação temporal para evitar inferir produção | Rever o cadastro após trocar uma linha ou máquina |
| ADR-003 | Repetições limitadas para evitar uma fila interminável | Suporte investiga bloqueios e repete após correção |
| ADR-004 | Portal central no Bridge para reunir os dados sem replicar a lógica do OEE | O login depende do OEE. Falha de leitura do FlowGuard admite consulta parcial. |
| ADR-005 | Separação de identidade para manter as ações na origem | OEE delimita máquinas, conta técnica lê e conta pessoal FlowGuard atua |
| ADR-006 | Instalação por empresa para separar dados e segredos | Repetir configuração, recuperação e aceitação nos cinco destinos |
| ADR-007 | Projeção por componente e critério explícito para permitir auditoria | Sem perfil validado não assumir capacidade preditiva industrial |
| ADR-008 | Serviços locais em rede partilhada para aceitar chamadas HTTP de loopback | Utilizar apenas em desenvolvimento. Produção exige origens HTTPS independentes. |

[Contexto e provas de aceitação](../manuais/engenharia.md)
