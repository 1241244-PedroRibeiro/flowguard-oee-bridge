# Portal de operações

O Bridge disponibiliza o portal de operações em `/portal/`. O FlowGuard continua responsável pelos alertas e estados de linha. O OEE-Sentinel continua responsável pelos turnos e indicadores. O Bridge apresenta os dados e as correlações temporais guardadas em PostgreSQL.

## Experimentar sem serviços

Para arrancar os três serviços, abrir Abrir-Portal-Fabrica.cmd. Consultar arranque-local.md. A pré-visualização abaixo é apenas para desenvolvimento da interface.

Na raiz do projeto, com Node.js e pnpm instalados:

```powershell
pnpm build
pnpm portal:preview
```

Abrir [http://localhost:3070/portal/](http://localhost:3070/portal/). Entrar com `demo@local.test` e `DemoPortal-2026!`. Esta demonstração usa dados simulados e não liga aos sistemas de produção. Terminar com Ctrl+C.

## Ligar aos serviços reais

Configurar o ambiente privado do Bridge conforme a instalação existente. Acrescentar:

| Variável | Valor |
|---|---|
| PORTAL_ORIGIN | Origem HTTPS do Bridge, por exemplo `https://bridge.empresa.pt` |
| FLOWGUARD_BASE_URL | Origem HTTPS do FlowGuard da empresa |
| FLOWGUARD_EMAIL | Conta de serviço FlowGuard com acesso de leitura às linhas e alertas |
| FLOWGUARD_PASSWORD | Palavra-passe dessa conta, no gestor de segredos |

O `OEE_BASE_URL` existente aponta para o OEE-Sentinel. O `OEE_EMAIL` e o `OEE_PASSWORD` existentes servem o worker. Cada utilizador do portal entra com a sua própria conta OEE-Sentinel. O acesso às máquinas é limitado ao resultado da API de máquinas dessa conta. Os mapeamentos em `MAPPINGS_FILE` associam os UUID das linhas aos códigos das máquinas.

Em desenvolvimento, são permitidas origens HTTP de loopback, por exemplo `http://localhost:3060` e `http://localhost:3050`. Em produção é obrigatório HTTPS. O portal só é ativado quando `PORTAL_ORIGIN` está definido. Sem as três variáveis FlowGuard, o portal mostra a indisponibilidade dessa fonte.

Após configurar, reiniciar o Bridge e abrir `PORTAL_ORIGIN/portal/`. Em Docker Compose, usar o ficheiro de ambiente privado e os overrides HTTPS da instalação. Restringir o acesso ao portal à rede de operações. O certificado deve ser confiável pelos containers. As sessões expiram após 15 minutos e são locais ao processo, pelo que uma reinicialização exige novo início de sessão. Para várias réplicas, configurar afinidade de sessão ou implementar armazenamento partilhado antes da utilização.

## Verificação pelo operador

1. Entrar com a conta OEE e confirmar as máquinas autorizadas.
2. Em **Máquinas**, selecionar uma máquina e abrir **Ver turnos e OEE**.
3. Em **Alertas**, verificar a linha e a gravidade. Confirmar o mapeamento com o responsável da fábrica.
4. Em **Correlações**, localizar um alerta recebido pelo webhook e confirmar o estado e o turno. A associação temporal não demonstra causalidade.
5. Se uma fonte estiver indisponível, consultar o responsável técnico. O portal não envia comandos às máquinas e permite reconhecer ou resolver alertas com credenciais pessoais FlowGuard.

Os alertas apresentados são os 100 mais recentes devolvidos pelo FlowGuard, filtrados pelo âmbito da conta. As correlações são filtradas a partir dos 100 eventos mais recentes do Bridge. A página atualiza automaticamente a cada 30 segundos.

## Vida útil restante
Em FlowGuard, escolha a linha e o sensor. A estimativa representa tempo de calendário até ao limite de degradação do componente, assumindo condições constantes. Não use como garantia de funcionamento seguro. Na pré-visualização simulada selecione PRESSA-B2.

Configure RUL_PROFILES_JSON no ambiente do Bridge por instalação e recrie o serviço. Exemplo exclusivamente fictício, substituindo a chave pelo UUID do sensor:

```json
{"UUID-DO-SENSOR":{"component":"Rolamento de ensaio","unit":"mm/s","limit":11,"since":"2026-01-01T00:00:00Z","minHours":24,"maxGapHours":2,"horizonHours":48}}
```

Defina since em UTC após a última substituição ou alteração de regime. O limite crescente tem de ser validado pela manutenção com histórico de falhas e especificações do fabricante. Só use sinais comparáveis sob carga estável. Valide o erro em ciclos de vida independentes antes de qualquer utilização operacional.

A regressão linear usa até 100 leituras brutas com horas reais. Exige 20 pontos, duração mínima minHours, intervalos e idade até maxGapHours, R² global de pelo menos 0,8 e de 0,6 na metade recente, com declive recente entre 50% e 150% do global. Extrapola desde o último valor pelo declive global e desconta o tempo decorrido. Limita a previsão ao menor entre horizonHours e a duração observada. Estes filtros são heurísticos. A estimativa não mede a vida conjunta da máquina nem gera comandos ou alertas automáticos.
