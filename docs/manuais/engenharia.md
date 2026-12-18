# Arquitetura e decisões

**Para engenharia, auditoria e aceitação** · Edição de 18 de dezembro de 2026

## Mapa de funcionalidades e responsabilidades

| Área | Fonte e função | Limite | Requisito e prova |
|---|---|---|---|
| Visão geral e Máquinas | OEE delimita o acesso. FlowGuard informa o estado das linhas. | Sem mapeamento, a linha fica fora da consulta. | BR-03, BR-09 · A02 |
| FlowGuard | Sensores, leitura bruta, média, mediana e limites atuais | Até 100 amostras por sensor | BR-11 · A08 |
| Vida útil | Projeção calculada pelo Bridge | Critério por componente e regime comparável | BR-12 · A09 |
| Alertas | FlowGuard valida o reconhecimento e a resolução | Identidade pessoal e perfil autorizado | BR-11 · A07 |
| OEE e turnos | OEE calcula e guarda os indicadores | Importação de produção na origem | BR-04, BR-09 · A03, A08 |
| Correlações | Bridge guarda o alerta e a cópia do turno | Reprocessamento reservado ao suporte | BR-01 a BR-07 · A03 a A06 |
| Infraestrutura | Instalação, proteção, monitorização e recuperação | Evidência independente por empresa | BR-08, BR-10 · A01, A10 a A12 |

## Fluxos ilustrados

Os esquemas seguintes mostram o desenho implementado e os controlos previstos. A aprovação de cada instalação depende das provas no fim deste manual.

<!-- diagramas -->

## Percurso de uma ocorrência

| Etapa | Quem decide | Evidência que deve ficar |
|---|---|---|
| 1 · Recolha | FlowGuard valida sensor ativo, unidade e leitura | ID da leitura, instante e valor bruto |
| 2 · Avaliação | Motor de telemetria calcula estatísticas e compara a média com os limites | Média, mediana, janela e gravidade |
| 3 · Persistência | FlowGuard grava leitura, eventual alerta, mudança de estado e mensagem de saída na mesma transação | ID do alerta e ID distinto da entrega |
| 4 · Entrega | Emissor assina e envia o conteúdo original | Resultado HTTP e estado da fila de saída |
| 5 · Receção | Bridge valida assinatura, identificadores e conteúdo, grava antes de confirmar | ID único e resumo dos bytes |
| 6 · Associação | Processo de fundo associa linha, máquina e turno | Estado, tentativas e cópia dos indicadores |
| 7 · Consulta | Portal combina fontes segundo as máquinas autorizadas | Hora, linha, estado e turno |
| 8 · Intervenção | Utilizador confirma uma ação com identidade FlowGuard | Estado atualizado na origem e ordem de trabalho |

A produção segue um percurso independente. O OEE recebe os registos, valida máquina e janela, calcula indicadores e disponibiliza os turnos pela API. A previsão é calculada a pedido no Bridge quando se consulta um sensor. Pode existir sem correlação. O reconhecimento de um alerta não recalcula o OEE nem elimina a ocorrência.

## Contrato de entrega

O emissor envia JSON por POST /api/v1/events/flowguard com X-FlowGuard-Event-Id e X-FlowGuard-Signature. O segundo contém o prefixo sha256= e o HMAC-SHA256 hexadecimal dos bytes transmitidos. Preserve o corpo sem normalizar espaços ou ordem dos campos. O limite é 32 KiB. Campos exigidos — alertId, sensorId, lineId, readingId, severity, message e triggeredAt com zona horária. A mensagem aceita 1 a 2048 caracteres. Gravidades permitidas — WARNING e CRITICAL.

| HTTP | Interpretação para o emissor |
|---|---|
| 202 | Gravação nova. A associação ainda pode estar pendente. |
| 200 | Mesmo identificador e conteúdo já guardado |
| 400 ou 401 | Verificar identificadores, formato do corpo, segredo e assinatura |
| 409 | Mesmo identificador com bytes diferentes. Investigar a origem antes de reenviar. |
| 413 ou 415 | Verificar tamanho e codificação do corpo |
| 503 | Serviço indisponível. Inspecionar dependências e fila de saída. |

O FlowGuard tenta a entrega até cinco vezes em falhas de rede, 429 ou 5xx. Outros erros HTTP podem terminar a entrega imediatamente. No Bridge, cada reserva de trabalho dura 60 segundos e usa um identificador exclusivo. Apenas o detentor atual pode concluir a gravação. As consultas externas ao OEE ficam fora da transação do Bridge.

O processo procura turnos numa janela de 48 horas para cada lado do alerta, pois a origem devolve turnos contidos na consulta. Aceita um único turno da máquina com início inclusivo e fim exclusivo. Sem turno ou perante falha transitória, repete até 48 tentativas com espera inicial de 30 segundos, duplicada até uma hora. Sem mapeamento, com ambiguidade ou erro permanente, bloqueia.

## Registo das decisões implementadas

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

## Sessões e fronteiras de acesso

A sessão utiliza um cookie HttpOnly, SameSite Strict e Secure em HTTPS, limitado a /portal. O token OEE permanece no servidor. Reiniciar invalida sessões. Várias réplicas exigem afinidade ou armazenamento partilhado. O limite de entrada do portal é global por processo, 60 pedidos por minuto, com até 500 sessões. A política do OEE limita a 10 entradas por minuto por IP. Teste o pico de mudança de turno, pois o Bridge pode concentrar os pedidos no mesmo endereço.

Uma ação sobre um alerta exige sessão, origem correta, alerta recente de linha autorizada e credenciais pessoais aceites pelo FlowGuard. A conta de leitura deve ter privilégios mínimos. Na origem, o perfil OPERATOR também pode reconhecer alertas. Restrinja rotas técnicas onde possível. Nunca ative registo de corpos de autenticação ou cabeçalhos privados no proxy.

# Plano de aceitação

## Ensaios repetíveis

Execute em pré-produção com uma linha dedicada ao ensaio. Registe versão, ambiente, responsável, início e fim UTC, resultado obtido e referência da evidência. Não injete leituras artificiais em equipamentos em produção.

| Prova | Como executar | Resultado esperado |
|---|---|---|
| A01 · Arranque | Reiniciar anfitrião, aguardar serviços e abrir favorito autorizado | Login disponível, dados preservados e fontes acessíveis |
| A02 · Isolamento | Entrar como operador atribuído à máquina A e tentar consultar B | Sem dados da máquina B, incluindo sensores e eventos |
| A03 · Fluxo completo | Importar turno, gerar nova anomalia no FlowGuard e seguir o mesmo ID de entrega | DISPATCHED na origem, CORRELATED no Bridge e turno idêntico no OEE |
| A04 · Repetição | Reentregar os mesmos bytes assinados com o mesmo ID | HTTP 200 e uma única entrada. Alteração assinada com mesmo ID dá 409. |
| A05 · Turno atrasado | Emitir alerta antes do ficheiro e importar dentro do prazo de repetição | RETRY seguido de CORRELATED |
| A06 · Mapeamento | Usar linha de ensaio sem associação e depois corrigir, reiniciar e repetir | BLOCKED visível na API técnica e associação correta após intervenção |
| A07 · Alertas | Reconhecer como operador, tentar resolver sem permissão e depois como engenheiro | Nota guardada, recusa ao operador e resolução confirmada |
| A08 · Gráficos | Comparar uma amostra e um turno com as origens em PC e tablet | Valores, unidades e horas coerentes. Sem sobreposição de controlos. |
| A09 · Projeção | Testar série crescente conhecida, série estável, sensor inativo e dados antigos | Horas apenas na série elegível. Motivo visível nos restantes casos. |
| A10 · Falhas | Interromper temporariamente uma origem de ensaio e restaurar | Indicação de falha, recuperação e reconciliação das entregas |
| A11 · Segurança | Validar certificado, acesso fora da rede permitida, assinatura incorreta e sessão expirada | Certificado confiável e acessos indevidos recusados |
| A12 · Continuidade | Restaurar cópia isolada e simular incidente de fila | Dados reconciliados, alerta recebido e tempos registados |

## Ferramentas de verificação

Na raiz do Bridge, a equipa técnica pode executar os comandos abaixo. A verificação de release exige Docker e usa PostgreSQL descartável. O verificador online requer o perfil privado correto e o UUID da entrega. Substitua o domínio e o identificador pelos do ensaio.

```powershell
pnpm typecheck
pnpm build
pnpm test
./scripts/verify-release.ps1
node scripts/verify-live.cjs empresa-01 https://bridge.example.invalid UUID_DO_EVENTO
```

O verificador online consulta prontidão, evento, mapeamento, turno atual por API autenticada e métricas. Confirme à parte o mesmo ID na fila de saída FlowGuard. A coleção Bruno do Bridge e o teste PostgreSQL com origem simulada não demonstram por si só a entrega entre as três aplicações.

## Ficha de aprovação por instalação

| Campo a preencher | Registo |
|---|---|
| Empresa, ambiente e URL | _________________________________ |
| Versões dos três serviços e data UTC | _________________________________ |
| Linha, máquina, alerta, entrega e turno | _________________________________ |
| Resultados A01 a A12 e referências | _________________________________ |
| Cópia restaurada, duração e perdas | _________________________________ |
| Estado da calibração por componente | _________________________________ |
| Exceções, mitigação, responsável e prazo | _________________________________ |
| Formação, contacto de suporte e reversão | _________________________________ |
| Decisão, data e aprovadores | _________________________________ |

**Estado documental em 18 de dezembro de 2026.** A versão do Bridge teve 29 testes unitários e HTTP aprovados. Há evidência anterior de dois testes PostgreSQL e oito Bruno. A validação das cinco instalações continua em aberto. Não autorize a entrada em produção com falhas críticas de identidade, integridade, recuperação ou entrega. Se a calibração não estiver aprovada, mantenha os perfis de previsão desativados.
