# Guia de utilização do portal de operações

Consulte o [manual completo de operação](../manuais/operacao.md) para exemplos, gráficos e passagem de turno.

## Entrar

Abra o endereço HTTPS do Bridge fornecido pela empresa, seguido de `/portal/`. Entre com a sua conta OEE-Sentinel. Se não conseguir entrar, contacte o responsável pela instalação e confirme o acesso à rede da empresa.

## Utilizar no turno

| Ecrã | Utilização |
|---|---|
| Visão geral | Consulte as máquinas autorizadas, alertas críticos e correlações recentes. |
| FlowGuard | Escolha uma linha e um sensor. Compare a média móvel com os limites atuais. Consulte a hora da última leitura e o histórico de anomalias. |
| Máquinas | Pesquise pelo nome ou código e selecione **Ver turnos e OEE**. |
| Alertas | Consulte a gravidade, estado, hora e descrição dos alertas disponíveis. Filtre por gravidade. |
| OEE e turnos | Consulte disponibilidade, desempenho, qualidade e OEE dos turnos devolvidos pelo OEE-Sentinel. |
| Correlações | Consulte o estado da associação entre o alerta e o turno. |

O portal atualiza a visão geral a cada 30 segundos. Pode selecionar **Atualizar** a qualquer momento. As horas das tabelas são apresentadas em UTC. Termine a sessão ao abandonar um posto partilhado.

## Interpretar uma correlação

| Estado | Significado |
|---|---|
| PENDING | Evento recebido e a aguardar processamento. |
| PROCESSING | Evento em processamento. |
| RETRY | Nova tentativa agendada. |
| CORRELATED | Alerta associado ao turno que contém a hora do alerta. |
| BLOCKED | O responsável pela integração deve investigar. |

A associação é temporal e não demonstra causalidade. O portal permite tratar alertas e não envia comandos às máquinas. Em Alertas, selecione Reconhecer e registe uma nota de diagnóstico. Após a intervenção, um engenheiro ou administrador pode selecionar Resolver. Confirme cada ação com uma conta pessoal FlowGuard. A conta técnica do portal está excluída. O gráfico apresenta as últimas 100 amostras por ordem de recolha. O espaçamento entre pontos não representa o tempo decorrido. Os limiares permitem detetar anomalias. Não indicam quando uma máquina vai avariar.

## Pedir apoio

Se uma fonte estiver indisponível, se faltar uma máquina ou se um evento estiver bloqueado, contacte o responsável pela integração. Indique a máquina, a hora e o estado observado. Nunca envie palavras-passe, tokens ou chaves.
