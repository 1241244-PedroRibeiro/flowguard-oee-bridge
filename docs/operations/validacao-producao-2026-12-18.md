# Validação de entrada em produção — 18 de dezembro de 2026

## Decisão

Estado de código promissor, com entrada em produção condicionada à validação da infraestrutura e à entrega real entre os três serviços. A verificação local não comprova disponibilidade em produção.

## Evidência recolhida

| Verificação | Resultado |
|---|---|
| Compilação TypeScript e análise de tipos | Passaram na execução do utilizador com pnpm e foram repetidas com sucesso nesta sessão. |
| Testes unitários e HTTP do Bridge | 16 passaram, 0 falharam nas duas execuções. |
| Instalação com pnpm e lockfile | Passou na execução comunicada pelo utilizador, com pnpm 11.25.0. |
| PostgreSQL | 2 testes passaram na execução comunicada pelo utilizador, incluindo deduplicação, leases e correlação com OEE simulado. |
| Bruno com PostgreSQL | 8 pedidos e 8 testes passaram na execução comunicada pelo utilizador. |
| Contratos | Inspeção estática dos campos do webhook, assinatura, login e DTO de turnos nos três repositórios. |
| Serviços locais | Bridge e OEE-Sentinel indisponíveis nas portas de exemplo verificadas. |

## Preparação para cinco empresas

Foram preparados cinco perfis privados, uma configuração HTTPS opcional com Caddy e um verificador de eventos reais. O typecheck, build e 22 testes passaram após estas alterações. A configuração Compose dos cinco perfis passou em `docker compose config --quiet` com valores de exemplo para o ingresso. O motor Docker permanece inacessível nesta sessão. Não foi emitido qualquer certificado nem validada uma ligação real entre os três serviços.

Consultar [os perfis e o procedimento de instalação](../../deployments/README.md). O pré-voo continua a rejeitar os cinco perfis enquanto faltarem os endereços, contas e mapeamentos reais.

O Bridge guarda o resumo validado do alerta e o hash dos bytes assinados. Não guarda os bytes originais. Confirmar se existe requisito de arquivo integral antes da entrada em produção.

## Lista de entrada em produção

1. A pipeline local com pnpm 11.25.0, PostgreSQL e Bruno passou. Executar também a CI com Node 24 antes de publicar a versão.
2. Provisionar uma instância e base de dados por empresa, TLS, backups com restauro testado, monitorização e controlo de acesso à API de operações.
3. Configurar segredos distintos, conta OEE dedicada, mapeamentos reais e URL HTTPS do webhook. Confirmar acesso da conta aos turnos das máquinas mapeadas.
4. Executar migrações e verificar `/ready`. Enviar um alerta de teste em pré-produção pelo FlowGuard real, confirmar `CORRELATED` com o turno correto e repetir a entrega com o mesmo ID.
5. Testar um turno ainda inexistente, falha temporária do OEE e recuperação manual. Confirmar métricas e alertas de eventos bloqueados.
6. Validar o guia do cliente e entregar o endereço e a chave por canal seguro. Identificar responsável por incidentes e procedimento de reversão antes de ativar tráfego.

## Execução da verificação

Com PowerShell 7.2+, Node, pnpm 11.25.0, Docker funcional e acesso aos registos de pacotes, executar na raiz do projeto.

```powershell
.\scripts\verify-release.ps1
```

O script cria um contentor PostgreSQL temporário numa porta local livre, executa a instalação e os testes e termina o contentor que criou. Se falhar, interrompe a sequência e apresenta o erro. A coleção Bruno com PostgreSQL utiliza o executor previsto no projeto.

## Reversão

Suspender o envio no FlowGuard ou o acesso ao webhook conforme o plano operacional, preservar a base de dados e a outbox e reverter para a imagem anterior compatível com a migração. Verificar a fila e reconciliar entregas falhadas antes de retomar. Evitar apagar eventos, pois os seus IDs asseguram deduplicação.
