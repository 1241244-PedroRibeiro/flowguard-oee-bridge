# Instalação e responsabilidades

**Para administração de sistemas, engenharia e suporte** · Edição de 18 de dezembro de 2026

A instalação produtiva é independente por empresa. Cada cliente conserva os seus serviços, três bases, mapeamentos, segredos, volumes e política de retenção. O operador precisa do endereço do Bridge e de uma conta pessoal. A equipa técnica gere os serviços em segundo plano.

## Escolher o ambiente

| Ambiente | Acesso | O que demonstra |
|---|---|---|
| Pré-visualização | http://localhost:3070/portal/ | Interface com dados em memória. PRESSA-B2 tem perfil de vida útil simulado. Ações de escrita desativadas. |
| Ensaio integrado | http://localhost:3060/portal/ | Três aplicações locais e bases persistentes, com dados sintéticos |
| Cliente | Origem HTTPS da empresa seguida de /portal/ | Dados da instalação após configuração e aceitação documentada |

No ensaio integrado, a primeira leitura é de MAQ-01. Um histórico de um ponto não permite estimar vida restante. O perfil de demonstração de PRESSA-B2 pertence exclusivamente à pré-visualização.

## Arranque local de raiz

1. Instale Node.js 24 e Docker Desktop com containers Linux. Coloque flow-guard-engine, oee-sentinel e flowguard-oee-bridge lado a lado. Verifique a porta 3060 e o acesso aos registos das imagens.
2. Na pasta do Bridge, faça duplo clique em **Abrir-Portal-Fabrica.cmd**. A primeira execução constrói as imagens. O lançador tenta abrir Docker Desktop no caminho convencional do Windows. Se estiver instalado noutro local, inicie-o antes.
3. O processo gera a configuração privada em .local-factory, executa migrações e aguarda as APIs. A rede partilhada pelos três serviços permite comunicação por loopback. Apenas a porta 3060 é publicada no PC. As bases permanecem internas.
4. O ensaio importa um turno de oito horas para MAQ-01 se a janela ainda não existir. Só envia uma leitura de vibração de exemplo se a linha ainda não tiver alertas. Procura depois uma correlação da linha com MAQ-01 nos 100 eventos mais recentes e testa o acesso ao portal e ao FlowGuard.
5. O navegador abre quando as verificações passam. O ficheiro privado Acessos-Locais.txt contém os acessos do ensaio. Apesar do nome da conta, o bootstrap local do OEE atribui privilégios de administrador. Não distribua estes acessos a clientes.
6. Feche a janela depois do arranque. Para uma abertura a frio, utilize **Parar-Portal-Fabrica.cmd** e volte ao passo 2. Os volumes persistem. Para repetir o primeiro arranque, use uma cópia totalmente isolada com outro projeto Compose, volumes e portas próprios. Nunca limpe os volumes da instalação para testar.

**Limite do ensaio.** Um evento antigo pode satisfazer o verificador. Para provar uma entrega nova, compare o ID de um novo evento na origem e no destino. A pré-visualização isolada requer pnpm 11.25.0, instalação das dependências, pnpm build e pnpm portal:preview. Os acessos fictícios constam do guia técnico do portal.

## Preparação por empresa

| Perfil provisório | Destino | Porta interna do anfitrião | Controlo específico |
|---|---|---|---|
| empresa-01 | PC 1 | 3061 | Arranque após reinício e energia |
| empresa-02 | PC 2 | 3062 | Acesso da rede fabril e recuperação |
| empresa-03 | Cloud 1 | 3063 | Rede privada, entrada HTTPS e volumes persistentes |
| empresa-04 | Cloud 2 | 3064 | Isolamento, cópia externa e regras do fornecedor |
| empresa-05 | VM ou servidor | 3065 | Proxy interno, certificados e restauro da VM |

As portas destinam-se ao proxy. Em cada PC, valide reinício completo, início do motor Docker e disponibilidade sem intervenção do operador. A política de reinício dos containers depende do motor em execução. A configuração cloud pressupõe um anfitrião Compose. Adapte a serviços geridos antes de instalar. Os cinco perfis são modelos, sem evidência de cinco instalações operacionais.

## Ordem de instalação em produção

**1. Infraestrutura.** Reserve DNS, certificados, armazenamento e cópias. Sincronize os relógios. Defina quem pode aceder ao portal, API técnica e webhook. Use HTTPS com cadeia de confiança válida também dentro dos containers. Em rede privada, distribua a CA da empresa. O exemplo Caddy pressupõe ligação direta e acesso às portas 80 e 443.

**2. FlowGuard.** No backend, configure PostgreSQL 16, DATABASE_URL ou DB_*, NODE_ENV=production, JWT_SECRET exclusivo e CORS_ALLOWED_ORIGINS. Execute npm run migrate e, só na primeira instalação, npm run bootstrap:admin com BOOTSTRAP_ADMIN_EMAIL e BOOTSTRAP_ADMIN_PASSWORD temporários. Remova-os. Inicie o serviço com npm start e confirme /api/v1/health. O Compose de desenvolvimento inclui contas de ensaio. Em produção utilize migrações sem dados de exemplo.

**3. OEE-Sentinel.** No repositório OEE configure POSTGRES_PASSWORD, OEE_CONNECTION_STRING, OEE_SIGNING_KEY, QUESTPDF_LICENSE e REVERSE_PROXY_IP. Use OEE_MIGRATE=true e credenciais BOOTSTRAP_EMAIL e BOOTSTRAP_PASSWORD no primeiro arranque. Execute o Compose de produção desse projeto com nome exclusivo. Valide /api/v1/health e /login, retire o bootstrap e desative a migração automática. Preserve as chaves de proteção de dados.

**4. Cadastro.** No FlowGuard registe setor, linha, sensor, unidade, limites e janela de amostras. No OEE registe máquina ativa, ciclo ideal, duração planeada, motivos de paragem e utilizadores. Para cada par, documente setor, UUID da linha, código OEE, número de série e responsável. Confirme fisicamente a correspondência e a unidade antes de ativar o webhook.

**5. Bridge.** Na raiz do projeto execute os comandos seguintes. Edite o perfil privado entre a geração e a verificação. O gerador preserva diretórios existentes.

```powershell
node scripts/prepare-deployments.cjs
# Preencher os perfis privados e os respetivos mappings.json
node scripts/prepare-deployments.cjs --check
```

| Configuração | Como preencher |
|---|---|
| POSTGRES_PASSWORD e DATABASE_URL | Mesmo segredo. Codificar caracteres especiais na URL. O nome interno da base no Compose é postgres. |
| OEE_BASE_URL, OEE_EMAIL, OEE_PASSWORD | Origem HTTPS e conta dedicada com leitura de todos os turnos mapeados |
| FLOWGUARD_BASE_URL, FLOWGUARD_EMAIL, FLOWGUARD_PASSWORD | Origem HTTPS e conta técnica para consultas. Limitar permissões e rotas na origem. |
| PORTAL_ORIGIN | Origem exata do navegador, incluindo porta se aplicável, sem /portal/. Se omitida, o portal fica desativado. |
| BRIDGE_MAPPINGS_FILE, BRIDGE_HOST_PORT | Caminho do ficheiro privado no anfitrião e porta de loopback |
| FLOWGUARD_WEBHOOK_SECRET, OPERATIONS_KEY | Dois segredos independentes com pelo menos 32 caracteres aleatórios. Reservar a chave de operações ao suporte. |
| BRIDGE_DOMAIN, OPS_ALLOWED_CIDRS, FLOWGUARD_ALLOWED_CIDRS | Domínio e redes autorizadas para o exemplo TLS. Confirmar o endereço que o proxy recebe. |
| RUL_PROFILES_JSON | Perfis opcionais por sensor. Configuração manual, validada separadamente |

O ficheiro mappings.json é um objeto JSON com UUID da linha como chave e código OEE como valor. Use 2 a 32 caracteres maiúsculos, dígitos ou hífen. Recrie o serviço após mudar a configuração. O verificador de perfis não valida a rede, as contas, o portal, a calibração nem os certificados. Variáveis exportadas no terminal podem sobrepor-se ao ficheiro.

```powershell
docker compose --env-file deployments/private/empresa-01/.env.production -p empresa-01 -f compose.production.yml config --quiet
docker compose --env-file deployments/private/empresa-01/.env.production -p empresa-01 -f compose.production.yml up -d --build
docker compose --env-file deployments/private/empresa-01/.env.production -p empresa-01 -f compose.production.yml ps -a
```

Substitua empresa-01 em todos os argumentos. Se usar Caddy, acrescente -f compose.tls.yml depois do primeiro ficheiro em cada comando. A instalação de produção do Bridge pressupõe as outras duas aplicações já instaladas. Confirme migrate com saída 0, /ready com HTTP 200 e abertura do portal. Configure no FlowGuard WEBHOOK_URL com a origem HTTPS seguida de /api/v1/events/flowguard e WEBHOOK_SECRET igual ao segredo do recetor.

# Engenharia de manutenção

## Configuração da projeção

Para cada componente, registe o UUID do sensor, unidade, condições de carga, curva de degradação esperada, data da última intervenção, responsável e evidência que suporta o limite. O exemplo é fictício e ilustra o formato do valor de RUL_PROFILES_JSON.

```json
{
  "UUID-DO-SENSOR": {
    "component": "Rolamento de ensaio",
    "unit": "mm/s",
    "limit": 10,
    "since": "2026-01-01T00:00:00Z",
    "minHours": 24,
    "maxGapHours": 2,
    "horizonHours": 48
  }
}
```

Em ficheiro de ambiente guarde o JSON numa linha entre aspas simples. Substitua a chave pelo ID exato. Um perfil malformado pode impedir o arranque. Após manutenção ou troca de sensor, atualize since em UTC e reavalie a validade do modelo.

O Bridge seleciona as últimas 100 leituras brutas, ordena-as por instante e exclui as anteriores a since. Exige 20 amostras distintas, duração mínima minHours, intervalos e idade até maxGapHours e unidade coincidente. Uma amostra por minuto cobre no máximo 99 minutos nesta consulta. Nesse caso um mínimo de 24 horas é inalcançável. Reveja a estratégia de recolha antes de reduzir a exigência.

A regressão linear usa tempo decorrido. Exige crescimento, R² global de pelo menos 0,8 e R² da metade recente de pelo menos 0,6. O declive recente deve estar entre 50% e 150% do global. Uma ultrapassagem anterior seguida de descida impede a projeção. O horizonte é o menor entre a duração observada e horizonHours. São critérios heurísticos do código.

## Validar antes de usar em decisões

1. Separe ciclos completos de degradação por equipamento. Reserve ciclos independentes para teste. Exclua períodos após substituição e registe mudanças de carga.
2. Em cada instante de teste use apenas dados disponíveis até esse momento. Compare a projeção com o tempo até à ultrapassagem efetivamente observada. Registe à parte séries sem ultrapassagem observada.
3. Calcule erro absoluto mediano, proporção de previsões excessivamente otimistas, cobertura e casos sem estimativa. Defina critérios aceitáveis com manutenção antes do ensaio.
4. Compare com inspeções e ordens de trabalho. Documente versão, perfil, período e aprovação. Suspenda o perfil se mudar o regime ou se o erro ultrapassar o limite aprovado.

# Suporte e continuidade

## Diagnosticar por sintoma

| Sintoma | Verificação e resposta |
|---|---|
| Navegador sem ligação | Confirmar endereço e ambiente. Verificar Docker, porta, proxy, DNS e certificado. No ensaio local verificar a etapa do lançador. |
| API responde mas portal devolve 404 | Conferir PORTAL_ORIGIN e rede permitida pelo proxy. Confirmar que a imagem inclui public/portal. |
| Entrada falha | Testar saúde do OEE, conta ativa e origem do navegador. Um 401 pode também refletir falha do OEE. Perante 429 aguardar a janela de limitação. |
| Visão geral sem FlowGuard | Verificar origem, TLS e conta técnica. Testar leitura de linhas e alertas. Conferir mapeamentos e âmbito OEE. |
| Alerta presente mas sem evento | Conferir URL, segredo, resposta do webhook e fila de saída do FlowGuard. Comparar ID do evento, diferente do ID do alerta. |
| Evento bloqueado | Consultar motivo técnico, corrigir mapeamento, permissões ou sobreposição de turnos antes de repetir. |
| Indicador difere do OEE | Comparar IDs de turno, UTC e data de correção. A associação guarda uma cópia que pode precisar de reprocessamento. |
| Sem previsão | Verificar perfil, ID, unidade, frequência, duração, datas, atividade e estabilidade da tendência. |

## Monitorização e recuperação de eventos

Consulte /health para o processo e /ready para a ligação à tabela de migrações. Verifique ambas as origens em /api/v1/health. Monitorize /metrics do Bridge com X-Operations-Key. Acompanhe bridge_events por estado, bridge_oldest_pending_seconds, falhas de prontidão e a fila de saída FlowGuard. Defina limites de atraso segundo o horário real de importação dos turnos. Teste o encaminhamento para o responsável de prevenção.

A API técnica exige X-Operations-Key. Use um cliente autorizado com segredo injetado. GET /api/v1/events?limit=100&offset=0 lista a primeira página. Incremente offset por página. GET /api/v1/events/{id} apresenta a ocorrência e o motivo. Guarde evidência antes de POST /api/v1/events/{id}/retry. Esta operação limpa a correlação anterior e repõe o contador. HTTP 202 indica enfileiramento. HTTP 409 indica processamento ativo. Aguarde e volte a consultar. O reprocessamento no Bridge só se aplica a eventos já recebidos.

## Cópia, restauro e reversão

1. Acorde perda máxima de dados e tempo máximo de recuperação por empresa. Identifique responsáveis, localização das cópias, retenção e autorização de acesso. Registe versões de imagens, esquema e configuração.
2. Preserve as três bases, volumes de chaves OEE, ficheiros de origem necessários, perfis, mapeamentos e segredos por canais protegidos. Utilize cópias PostgreSQL consistentes. Registe a hora UTC e o último ID entregue em cada sistema.
3. Execute o ensaio numa rede isolada sem saída para clientes. Exemplo para uma base por vez, com ligações predefinidas pelo administrador e uma base de destino nova e vazia. Nunca aponte o restauro à base ativa.

```text
pg_dump --format=custom --file=bridge.dump --dbname=service=bridge_origem
pg_restore --list bridge.dump
pg_restore --exit-on-error --no-owner --dbname=service=bridge_ensaio bridge.dump
```

4. Verifique contagens por estado, IDs, turnos e integridade dos mapeamentos. Confirme login e acesso restrito. Reconcilie entregas em trânsito com a fila de saída antes de permitir reenvios. Cronometre o restauro e registe perdas.
5. Em regressão, suspenda novas entregas de forma coordenada, preserve a fila e compare a compatibilidade da versão anterior com o esquema atual. Volte à imagem anterior apenas se compatível. Caso contrário, restaure para ambiente separado, reconcilie o intervalo e obtenha aprovação antes da comutação. Não apague volumes para reverter.
