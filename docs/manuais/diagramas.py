import subprocess,re,html
from xml.etree import ElementTree
graphs=[
('01 · Instalação de uma empresa','Replicar este conjunto separadamente em cada um dos cinco destinos. A chave técnica fica reservada à equipa de suporte e monitorização.',"""
"Operador" -> "Entrada HTTPS" [label="Sessão do portal"]
"Suporte" -> "Entrada HTTPS" [label="Chave técnica"]
"Entrada HTTPS" -> "Bridge" 
"Bridge" -> "FlowGuard" [label="Sensores e ações"]
"FlowGuard" -> "Entrada HTTPS" [label="Alerta assinado"]
"Bridge" -> "OEE-Sentinel" [label="Identidade e turnos"]
"Bridge" -> "Base Bridge"
"FlowGuard" -> "Base FlowGuard"
"OEE-Sentinel" -> "Base OEE"
"""),
('02 · Da leitura à entrega','O FlowGuard persiste a leitura e, quando aplicável, o alerta e a mensagem de saída na mesma transação. O HTTP 202 confirma apenas a receção durável.',"""
"Leitura validada" -> "Média móvel"
"Média móvel" -> "Guardar leitura" [label="Sem anomalia"]
"Média móvel" -> "Leitura, alerta e fila de saída" [label="Limiar atingido"]
"Leitura, alerta e fila de saída" -> "Validar assinatura e conteúdo"
"Validar assinatura e conteúdo" -> "Rejeitar entrada" [label="Inválido"]
"Validar assinatura e conteúdo" -> "Comparar ID e resumo" [label="Válido"]
"Comparar ID e resumo" -> "202 · Guardado" [label="Novo"]
"Comparar ID e resumo" -> "200 · Duplicado" [label="Idêntico"]
"Comparar ID e resumo" -> "409 · Conflito" [label="Bytes diferentes"]
"""),
('03 · Ciclo do evento no Bridge','Uma reserva expirada pode ser retomada com novo token. O suporte pode reenfileirar eventos sem reserva ativa. O reprocessamento remove a cópia anterior.',"""
"Pendente" -> "Em processamento" [label="Reserva de 60 s"]
"Em processamento" -> "Correlacionado" [label="Turno único"]
"Em processamento" -> "Nova tentativa" [label="Falha transitória"]
"Nova tentativa" -> "Em processamento" [label="Após espera"]
"Em processamento" -> "Bloqueado" [label="Erro permanente ou limite"]
"Bloqueado" -> "Pendente" [label="Após correção"]
"""),
('04 · Identidade e tratamento de alertas','O portal verifica a sessão, a origem e o acesso à linha antes de transmitir a ação. O FlowGuard aplica as permissões pessoais. O estado do alerta é independente da correlação.',"""
"Conta OEE" -> "Sessão do portal" -> "Verificar máquina e linha"
"Verificar máquina e linha" -> "Recusar acesso" [label="Fora do âmbito"]
"Verificar máquina e linha" -> "Alerta aberto" [label="Autorizado"]
"Alerta aberto" -> "Reconhecido" [label="Conta FlowGuard e nota"]
"Reconhecido" -> "Resolvido" [label="Engenheiro ou administrador"]
"""),
('05 · Quando apresentar uma previsão','O limite de fim de vida é configurado pela engenharia. O cálculo usa o tempo real entre leituras. Um sinal estável pode não produzir estimativa.',"""
"Sensor ativo e perfil definido" -> "Validar datas, unidade e atualidade"
"Validar datas, unidade e atualidade" -> "Critério atingido" [label="Último valor no limite ou acima"]
"Validar datas, unidade e atualidade" -> "Verificar histórico" [label="Abaixo do limite"]
"Verificar histórico" -> "Ajustar tendência" [label="Amostras e duração suficientes"]
"Verificar histórico" -> "Mostrar motivo" [label="Insuficiente"]
"Ajustar tendência" -> "Mostrar motivo" [label="Instável ou fora do horizonte"]
"Ajustar tendência" -> "Tempo até ao limite" [label="Projeção elegível"]
"""),
('06 · Arranque local de ensaio','A validação pode encontrar uma correlação anterior. Para comprovar um novo ciclo, siga um ID de entrega criado no próprio ensaio.',"""
"Lançador Windows" -> "Docker e configuração local"
"Docker e configuração local" -> "Três bases e migração do Bridge"
"Três bases e migração do Bridge" -> "Bridge, OEE e FlowGuard"
"Bridge, OEE e FlowGuard" -> "Verificar APIs e preparar exemplos"
"Verificar APIs e preparar exemplos" -> "Confirmar correlação e acesso"
"Confirmar correlação e acesso" -> "Abrir portal" [label="Sucesso"]
"Confirmar correlação e acesso" -> "Mostrar diagnóstico" [label="Falha"]
""")]
def render():
 out=[]
 for i,(name,caption,source) in enumerate(graphs):
  dot='''digraph G {
  graph [bgcolor="transparent",ranksep=.42,nodesep=.28]
  node [shape=box,style="rounded,filled",fillcolor="#e7f6f3",color="#218178",fontcolor="#153849",fontname="Arial",fontsize=13,margin=".16,.10"]
  edge [fontname="Arial",fontsize=11,color="#486879",fontcolor="#284e65",arrowsize=.7]
  '''+source+'}'
  svg=subprocess.check_output(['dot','-Tsvg'],input=dot.encode()).decode()
  svg=svg[svg.index('<svg'):]
  ElementTree.fromstring(svg)
  svg=re.sub(r'id="([^"]+)"',lambda m:'id="d'+str(i)+'-'+m[1]+'"',svg)
  svg=svg.replace('<svg ', '<svg style="width:100%;height:auto;max-height:490px" role="img" aria-label="'+html.escape(name)+'" ')
  out.append('<figure style="margin:32px 0;break-inside:avoid"><h3>'+name+'</h3>'+svg+'<figcaption>'+caption+'</figcaption></figure>')
 return ''.join(out)
