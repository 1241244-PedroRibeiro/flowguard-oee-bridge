# Começar o turno

**Para operadores e chefes de turno** · Edição de 18 de dezembro de 2026

Abra o endereço HTTPS fornecido pela fábrica e escolha **Entrar no portal** com a sua conta OEE-Sentinel. Num posto instalado, guarde o endereço nos favoritos. O responsável técnico mantém os serviços em funcionamento. Os operadores podem fechar o navegador sem parar a recolha.

> **Antes de confiar nos valores**  
> Confirme o nome da máquina, a linha e a hora da última leitura. A hora de atualização do ecrã indica quando o portal fez a consulta. Um sensor pode estar há horas sem transmitir. Se aparecer “dados de exemplo” ou “dados simulados”, está num ambiente de ensaio.

## Ronda de abertura em cinco passos

1. **Visão geral.** Verifique se aparece algum aviso de indisponibilidade. Se o FlowGuard estiver inacessível, trate a condição das linhas como desconhecida. Um traço significa informação em falta.
2. **Máquinas.** Pesquise pelo código da chapa da máquina. Confira o nome com o plano do turno. Se faltar uma máquina, peça ao responsável que confirme a atribuição da sua conta OEE e o mapeamento da linha.
3. **FlowGuard.** Escolha a linha e o sensor. Confira a unidade, a data e o estado ativo. Se existirem várias linhas para uma máquina, inspecione cada uma no seletor. O cartão da máquina apresenta a primeira linha correspondente.
4. **Alertas.** Filtre por gravidade e leia a descrição e o estado. Perante risco imediato siga o procedimento de segurança da fábrica. O portal não aciona a paragem de emergência.
5. **OEE e turnos.** Escolha a máquina e confirme início e fim. O turno mais recente pode ser diferente do turno em curso. A ausência de registos pode significar que o ficheiro ainda não foi importado.

## Onde encontrar cada resposta

| Pergunta | Ecrã | O que confirmar |
|---|---|---|
| Há uma linha em falha? | Visão geral | Estado reportado pelo FlowGuard e hora da leitura |
| Que sensor originou o aviso? | FlowGuard | Linha, número de série e histórico. Se a descrição for ambígua, peça o ID ao suporte. |
| A manutenção já viu o aviso? | Alertas | Estado reconhecido e registo da intervenção |
| O turno perdeu rendimento? | OEE e turnos | Disponibilidade, desempenho e qualidade do período |
| O alerta ocorreu durante o turno? | Correlações | Máquina, instante, início do turno e estado |
| Há uma previsão utilizável? | FlowGuard | Componente, unidade, histórico e critério de fim de vida |

A atualização automática ocorre a cada 30 segundos com a página visível, fora de formulários e diálogos. Use **Atualizar** após uma intervenção. As tabelas usam UTC. Registe também a hora local e o respetivo desfasamento na passagem de turno. A sessão do portal dura 15 minutos desde a entrada. Guarde as notas de trabalho no sistema aprovado pela fábrica.

# Tratar uma ocorrência

## Do aviso ao fecho

**Exemplo de formação.** Às 09h12 UTC surge um aviso de vibração. A máquina continua a produzir. O operador verifica a leitura e comunica à manutenção. O responsável compara a evolução com a carga da máquina e regista o resultado da inspeção.

1. Abra **Alertas**, identifique máquina, hora e descrição e escolha **Reconhecer**. Esta ação altera o registo no FlowGuard.
2. Introduza as credenciais pessoais do FlowGuard. A conta usada para entrar no portal pertence ao OEE. A conta técnica de consulta está excluída destas ações.
3. Escreva uma nota de 3 a 500 caracteres. Exemplo — “09h16 UTC, equipa B avisada, pedido OT-241 aberto, aguarda inspeção.” Confirme e verifique se passou a **Reconhecido**.
4. O engenheiro ou administrador verifica a intervenção segundo o procedimento da fábrica. Com o alerta reconhecido, escolhe **Resolver**, confirma a sua identidade e verifica o novo estado.
5. Volte a **FlowGuard** e confirme que existem novas leituras. Um alerta resolvido não garante a normalização do sensor. Se o sinal persistir, comunique a recorrência.

Se a confirmação falhar, atualize primeiro. Outra pessoa pode já ter tratado o alerta. Confirme a conta, o perfil e a ligação. Se o alerta deixou de aparecer, peça a consulta do histórico na origem. O portal apresenta apenas os 100 alertas recentes da instalação, filtrados pelas linhas autorizadas. A contagem de críticos inclui os reconhecidos ainda por resolver nesse conjunto.

## O que significa uma correlação

O FlowGuard regista a ocorrência. O Bridge verifica a linha associada, procura o turno no OEE e guarda uma cópia dos indicadores encontrados. O resultado responde a “quando aconteceu?”. Para determinar a causa de uma quebra de produção, compare o registo de paragens, as leituras e a inspeção técnica.

| Estado | Leitura prática | Ação |
|---|---|---|
| Pendente | Alerta recebido | Aguardar atualização |
| Em processamento | Consulta em curso | Evitar ações repetidas |
| A aguardar nova tentativa | Falta o turno ou houve uma falha temporária | Confirmar importação e comunicar atraso persistente |
| Correlacionado | Foi encontrado um turno compatível | Conferir máquina e período |
| Bloqueado | É necessária análise técnica | Comunicar máquina, hora e mensagem ao suporte |

Um alerta às 16h00 pertence ao turno que começa às 16h00 quando o turno anterior termina nessa hora. Se dois turnos abrangerem o mesmo instante, o Bridge bloqueia a associação. O painel mostra os últimos 100 eventos da instalação após filtragem. Uma linha sem mapeamento pode ficar invisível ao operador. O suporte consegue consultar a fila completa.

## Passagem de turno

Registe data e turno, máquina e linha, sensor e unidade, hora UTC da última leitura, estado do alerta, ordem de trabalho, ação pendente, responsável e prazo de revisão. Indique se faltam ficheiros OEE ou se uma fonte esteve indisponível. Confirme quem assume a ocorrência. Termine a sessão no posto partilhado.

# Interpretar os gráficos e o OEE

## Ler uma tendência

Em **FlowGuard**, selecione um sensor e percorra o gráfico com o ponteiro ou abra **Consultar leituras**. Compare o valor bruto, a média móvel e a mediana. A média resume a janela recente. A mediana ajuda a identificar valores isolados. Para vibração e contagem ótica, o motor pode filtrar desvios isolados antes do cálculo.

As linhas de aviso e crítico representam os limites atuais. Alterações anteriores de configuração podem explicar diferenças com alertas históricos. Os pontos estão espaçados por ordem de amostra. Consulte os horários para perceber se decorreram segundos ou horas. Uma única leitura produz um ponto. A vista abrange até 100 leituras por sensor.

**Exemplo.** Com limites fictícios de 4,5 e 7,1 mm/s, uma média de 5,0 mm/s situa-se na faixa de aviso. Uma leitura bruta de 7,3 mm/s pode coexistir com essa média. A classificação considera a média processada. Use os limites aprovados para o equipamento instalado.

## Reproduzir o cálculo do turno

Considere 480 minutos planeados, 60 minutos de paragem, 900 peças produzidas, 882 aprovadas e ciclo ideal de 25 segundos por peça. O tempo em operação é de 420 minutos, ou 25 200 segundos.

| Indicador | Cálculo do exemplo | Resultado |
|---|---|---|
| Disponibilidade | 420 ÷ 480 | 87,5% |
| Desempenho | 900 × 25 ÷ 25 200 | 89,29% |
| Qualidade | 882 ÷ 900 | 98% |
| OEE | Produto dos três fatores sem arredondamento | 76,56% |

Se cair a disponibilidade, procure paragens. Se cair o desempenho, confira a velocidade e o ciclo ideal configurado. Se cair a qualidade, consulte rejeições. O OEE limita o desempenho a 100% e usa qualidade neutra de 100% quando não há peças. Verifique sempre o volume produzido. O gráfico compara turnos recentes da máquina escolhida, numa consulta de sete dias anteriores até um dia à frente.

## Alimentar o OEE

A equipa autorizada utiliza a interface própria do OEE-Sentinel para importar o ficheiro ou configura a pasta de recolha. O portal do Bridge consulta resultados. Escolha máquina e janela UTC, confirme o ciclo e o tempo planeado, envie o CSV e verifique as linhas aceites e rejeitadas. Exemplo mínimo de formação:

```csv
timestamp,machine_code,quantity,error_code
2026-12-18T08:00:00Z,MAQ-01,10,ERR_OK
2026-12-18T08:05:00Z,MAQ-01,0,UNPLANNED_MECHANICAL
2026-12-18T08:10:00Z,MAQ-01,8,ERR_OK
```

Use registos ordenados, da mesma máquina e dentro da janela. Confirme que cada motivo existe e está ativo. QUALITY_SCRAP identifica rejeições. Se a janela já existir, investigue o turno original antes de corrigir. Após uma substituição, peça ao suporte que atualize as correlações afetadas.

# Vida útil restante

**O valor indica quanto tempo falta para um sinal atingir um limite técnico, se a tendência atual se mantiver.** Aplica-se ao componente selecionado. Uma máquina pode ter outros modos de avaria sem sensor. A estimativa não garante operação segura até à hora prevista.

## Exemplo explicado

Imagine um rolamento com limite de fim de vida definido em ensaio de 10 mm/s. A última leitura é 8 mm/s. O sinal cresce 0,1 mm/s por hora. Faltam 2 mm/s, o que corresponde a 20 horas desde a leitura. Se passou uma hora desde essa leitura, a projeção restante é 19 horas, desde que os critérios de validade permitam apresentar o resultado.

O painel mostra amostras, duração do histórico, tendência por hora e R². Um R² próximo de 1 significa que uma reta descreve bem os dados observados. Não equivale à probabilidade de avaria. Alterações de carga, regime, sensor ou manutenção podem invalidar a projeção.

| Mensagem ou situação | Próximo passo |
|---|---|
| Falta o critério | Pedir à engenharia um perfil validado para o sensor |
| Histórico insuficiente | Confirmar periodicidade, lacunas e tempo desde a intervenção |
| Sensor inativo ou leitura antiga | Verificar recolha, sincronização horária e conectividade |
| Dados inválidos | Conferir unidade, valores e relógio na origem |
| Tendência instável | Avaliar mudanças de regime e picos anteriores |
| Horizonte ultrapassado | Aguardar novas amostras e manter o plano preventivo |
| Limite atingido | Aplicar o procedimento de manutenção e segurança definido para o equipamento |

**Para comunicar ao suporte**, envie por canal autorizado o código da máquina, número de série, instante UTC, unidade, valor e mensagem do painel. Exclua palavras-passe, chaves e dados pessoais desnecessários.
