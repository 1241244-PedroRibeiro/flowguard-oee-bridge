# Entrada em produção

## Preparação das cinco empresas

Executar `node scripts/prepare-deployments.cjs` na raiz para criar cinco configurações privadas em `deployments/private/`. Os perfis usam identificadores provisórios. O comando preserva ficheiros existentes e gera segredos independentes. Preencher os endereços, contas e mapeamentos reais de cada empresa antes de arrancar. Consultar `deployments/README.md` para a distribuição por máquinas.

## 1. Validar numa máquina com Docker

Na raiz do Bridge, em Windows PowerShell 5.1 ou PowerShell 7, com Node e pnpm 11.25.0 instalados, executar `./scripts/verify-release.ps1`. A máquina precisa de acesso ao motor Docker e aos registos de imagens e pacotes. A verificação usa uma base PostgreSQL descartável.

## 2. Preparar pré-produção

Criar um ficheiro de ambiente privado a partir de `.env.production.example`. Configurar os valores através do gestor de segredos da empresa. Usar uma base dedicada, uma conta OEE com acesso aos turnos das máquinas e dois segredos distintos para o webhook e operações. A palavra-passe na URL da base deve estar codificada para URL e corresponder a `POSTGRES_PASSWORD`.

Criar o ficheiro indicado por `BRIDGE_MAPPINGS_FILE` com os UUID reais das linhas FlowGuard como chaves e os códigos reais das máquinas OEE como valores. Confirmar a associação com o responsável da fábrica. Não usar os identificadores de exemplo.

Configurar o proxy HTTPS para encaminhar o domínio do Bridge para a porta de loopback indicada por `BRIDGE_HOST_PORT`. Restringir `/api/v1/events` e `/metrics` à rede de operações. O webhook fica acessível ao emissor FlowGuard. O endereço `OEE_BASE_URL` deve ser uma origem HTTPS válida.

Com o ficheiro privado preparado, substituir o nome e o caminho nos comandos seguintes.

```powershell
docker compose --env-file .env.production -p empresa-staging -f compose.production.yml up -d --build
docker compose --env-file .env.production -p empresa-staging -f compose.production.yml ps
```

O serviço `migrate` deve terminar com código 0 e o Bridge deve ficar saudável. Consultar `/ready` pelo endereço HTTPS. Esta verificação confirma a base do Bridge; a ligação ao OEE é verificada no teste seguinte.

## 3. Validar a integração

No FlowGuard de pré-produção, definir `WEBHOOK_URL` para o endereço HTTPS do Bridge seguido de `/api/v1/events/flowguard`. Configurar `WEBHOOK_SECRET` com o mesmo segredo de `FLOWGUARD_WEBHOOK_SECRET` através do gestor de segredos.

Criar um alerta de teste através do fluxo normal do FlowGuard para uma linha mapeada e um instante dentro de um turno ativo no OEE. Consultar o evento no Bridge conforme o [guia](guia-cliente.md). Confirmar `CORRELATED`, o código da máquina e os limites do turno. Reentregar o mesmo evento pelo emissor e verificar que existe apenas uma entrada.

Em pré-produção, testar um turno em falta e uma falha temporária do OEE. Verificar `RETRY`, recuperação e, para falhas permanentes, `BLOCKED`. Após corrigir a causa, usar a operação de retry. Verificar `/metrics` com a chave de operações e configurar alertas para eventos bloqueados e idade crescente da fila.

## 4. Recuperação e entrada em produção

Fazer uma cópia da base e dos mapeamentos. Restaurar a cópia numa base isolada e conferir os eventos antes de aprovar a entrada em produção. Registar o responsável por incidentes, a versão da imagem e o procedimento de reversão. Aplicar a configuração específica da empresa após aprovação dos testes de pré-produção.

Entregar aos clientes autorizados o [guia de utilização](guia-cliente.md), o endereço HTTPS e os acessos pelo canal seguro definido pela empresa. Reserve a chave de operações ao suporte técnico. Entregue contas pessoais aos operadores. Consulte o [plano de aceitação](../manuais/engenharia.md).
