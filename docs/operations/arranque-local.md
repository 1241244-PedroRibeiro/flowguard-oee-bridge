# Arranque local do centro de operações

1. Instalar Docker Desktop com suporte a containers Linux e Node.js. Manter os três repositórios na mesma pasta, com os nomes `flowguard-oee-bridge`, `flow-guard-engine` e `oee-sentinel`.
2. Abrir `Abrir-Portal-Fabrica.cmd` por duplo clique na pasta do Bridge.
3. Aguardar pela abertura automática do portal. A janela apresenta o email e a palavra-passe locais. A primeira construção das imagens pode demorar.

O lançador inicia os três serviços e três bases PostgreSQL independentes. Prepara um turno de exemplo no OEE-Sentinel e uma leitura de teste no FlowGuard para verificar o fluxo do webhook. Os mapeamentos locais ligam apenas os dados de exemplo. A configuração e os acessos são guardados em `.local-factory/`, excluído do Git. O acesso HTTP fica limitado à porta local do Bridge.

Os containers continuam a funcionar depois de fechar a janela do lançador. Para parar esta instalação, abrir `Parar-Portal-Fabrica.cmd`. Os volumes e os dados ficam preservados.

Se o arranque falhar, a janela mantém a mensagem de erro visível. Confirmar que o Docker Desktop está disponível e que a porta 3060 está livre. Não apagar os volumes para resolver falhas de configuração.

Este arranque usa contas de seed e dados sintéticos e destina-se apenas a desenvolvimento local. Para clientes, seguir o procedimento de produção e configurar HTTPS, contas próprias e mapeamentos reais por empresa.
