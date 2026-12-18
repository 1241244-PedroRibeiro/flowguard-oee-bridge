# Instalação nas cinco empresas

Para ativar o portal em cada empresa, preencher também `PORTAL_ORIGIN`, `FLOWGUARD_BASE_URL`, `FLOWGUARD_EMAIL` e `FLOWGUARD_PASSWORD` no ficheiro privado. Consultar [Portal de operações](../docs/operations/portal.md). Os perfis existentes são preservados pelo gerador e podem precisar destas quatro linhas.

| Perfil provisório | Destino | Porta de loopback |
|---|---|---|
| empresa-01 | PC local 1 | 3061 |
| empresa-02 | PC local 2 | 3062 |
| empresa-03 | Cloud 1 | 3063 |
| empresa-04 | Cloud 2 | 3064 |
| empresa-05 | Servidor da empresa | 3065 |

Cada perfil corresponde a uma empresa, com base PostgreSQL, volume, credenciais e mapeamentos próprios. Os nomes são provisórios. O pacote cloud pressupõe um host com Docker Compose. Serviços geridos de containers e bases de dados precisam de adaptação ao fornecedor escolhido.

## Preparar

Na raiz do projeto, executar `node scripts/prepare-deployments.cjs`. São criados ficheiros em `deployments/private/empresa-XX/`, excluídos do Git. O comando preserva diretórios existentes. Os segredos de base, webhook e operações são gerados aleatoriamente por perfil. Restringir os ficheiros à conta de serviço e administradores através das permissões do sistema operativo.

Para cada empresa, preencher `.env.production` com a origem HTTPS real do OEE, a conta dedicada e a palavra-passe. Preencher `mappings.json` com pares de UUID de linha FlowGuard e código de máquina OEE confirmados pela empresa. Usar valores únicos por instalação. Se a palavra-passe contiver caracteres especiais, usar a sintaxe de valores entre aspas simples do ficheiro de ambiente Compose. Não colocar segredos no Git ou em mensagens.

Executar `node scripts/prepare-deployments.cjs --check`. O comando verifica os cinco perfis e assinala campos por preencher sem mostrar segredos. A validação é local e não testa ligações ou certificados.

## Instalar num host

Instalar Docker com Compose no host autorizado. Transferir apenas o perfil dessa empresa e os ficheiros necessários através do canal seguro aprovado. Executar na raiz do projeto, substituindo o identificador pelo perfil desse host.

```powershell
docker compose --env-file deployments/private/empresa-01/.env.production -p empresa-01 -f compose.production.yml up -d --build
docker compose --env-file deployments/private/empresa-01/.env.production -p empresa-01 -f compose.production.yml ps -a
```

Os comandos também se aplicam a um host Linux com Compose. O volume de mapeamentos é relativo à raiz do projeto. Em Linux, assegurar que o utilizador do container consegue ler o ficheiro montado, mantendo os segredos privados. Num host com vários perfis, usar um nome Compose e uma porta exclusivos por empresa. Variáveis já exportadas no terminal têm precedência sobre o ficheiro de ambiente; verificar que não existem valores antigos a sobrepor a configuração.

Configurar o proxy HTTPS e DNS de cada empresa para encaminhar para `127.0.0.1:PORTA`. Nas instalações locais, garantir que o FlowGuard alcança o endereço HTTPS e que o Bridge alcança o OEE. Na cloud, limitar a entrada ao emissor e à rede de operações. O webhook é `/api/v1/events/flowguard`; as restantes rotas de eventos e `/metrics` devem ficar restritas a operações.

Para um domínio público com DNS e portas 80/443 acessíveis, existe um override opcional `compose.tls.yml`. Configurar `BRIDGE_DOMAIN` e `OPS_ALLOWED_CIDRS` no ficheiro privado antes de o usar. Em redes privadas, usar o proxy e certificados de confiança da empresa. O certificado do OEE deve ser confiável dentro do container do Bridge.

Configurar também `FLOWGUARD_ALLOWED_CIDRS` com os endereços de origem do emissor. Separar vários CIDRs por espaços e colocar o valor entre aspas simples no ficheiro de ambiente. O Caddy verifica o IP da ligação direta. Se existir um balanceador à frente, usar o proxy empresarial com as regras de origem adequadas. O exemplo público pressupõe um único domínio por host e portas 80/443 livres.

```powershell
docker compose --env-file deployments/private/empresa-01/.env.production -p empresa-01 -f compose.production.yml -f compose.tls.yml up -d --build
```

O Caddy solicita certificados públicos automaticamente. Para DNS privado ou portas inacessíveis à autoridade certificadora, configurar TLS no proxy interno com a CA da empresa. Não desativar a validação de certificados.

## Aceitação por empresa

1. Confirmar migração concluída e `/ready` saudável.
2. Configurar `WEBHOOK_URL` no FlowGuard para o domínio dessa empresa e `WEBHOOK_SECRET` igual ao segredo do Bridge dessa empresa.
3. Enviar um alerta de teste em pré-produção, confirmar `CORRELATED` com o turno correto e repetir a entrega com o mesmo ID.
4. Verificar recuperação, métricas e restauro de backup em ambiente isolado.
5. Entregar o [guia de utilização](../docs/operations/guia-cliente.md) e o acesso por canal seguro aos responsáveis autorizados.

Após `pnpm build`, validar um evento recebido do FlowGuard com o comando seguinte, usando o domínio real e o UUID do evento no Bridge. Executar a partir de uma rede autorizada para operações.

```powershell
node scripts/verify-live.cjs empresa-01 https://bridge.dominio.tld UUID_DO_EVENTO
```

O verificador consulta o Bridge e o OEE real, compara o turno e verifica as métricas. Confirmar também o ID na outbox do FlowGuard para comprovar a entrega pelo emissor. Repetir para cada empresa.

Seguir o [procedimento de produção](../docs/operations/entrada-producao.md) para a reversão e operação. A ativação depende dos dados e da aprovação de cada empresa.
