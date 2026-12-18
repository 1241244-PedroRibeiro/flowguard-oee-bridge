from pathlib import Path
import subprocess,re,html
from html.parser import HTMLParser
folder=Path(__file__).resolve().parent
style="""
*{box-sizing:border-box}body{margin:0;background:#f1f5f7;color:#183248;font:17px/1.6 'Segoe UI',sans-serif}main{max-width:1080px;padding:4vw;margin-left:300px}nav{background:#102437;color:#ecffff;position:fixed;inset:0 auto 0 0;width:300px;overflow:auto;padding:28px 20px}nav b{color:#61dfc3;letter-spacing:2px;font-size:12px}nav a{display:block;color:inherit;text-decoration:none;padding:6px;border-radius:6px;font-size:15px;font-weight:600}nav a:hover,nav a:focus{background:#275365}nav ul{padding:0;list-style:none}nav ul ul{padding-left:12px;margin:3px 0 16px}nav ul ul a{color:#c3d7e2;font-weight:400;font-size:14px}article{background:white;border:1px solid #d5e0e6;border-radius:16px;padding:clamp(18px,4vw,48px);margin:25px 0}header{color:#007067;font-weight:700}h1,h2{line-height:1.2;letter-spacing:-.03em}h1{font-size:clamp(28px,4vw,42px);margin:0 0 20px}h2{font-size:24px;color:#006961;margin-top:38px}li{margin:6px 0}blockquote{margin:20px 0;padding:4px 20px;background:#e6f7f3;border-left:5px solid #00867e}table{width:100%;font-size:15px;border-collapse:collapse;line-height:1.5}th,td{padding:12px;text-align:left;vertical-align:top;border-bottom:1px solid #d5e0e6}th{background:#193d55;color:white}tr:nth-child(even){background:#f3f8fa}td:first-child{font-weight:600}pre{background:#132d41;color:white;padding:18px;border-radius:10px;white-space:pre-wrap;font-size:14px}main{overflow-wrap:anywhere}pre{word-break:break-all}a{color:#006961}
@media(max-width:900px){nav{position:static;width:auto;max-height:36vh}main{margin:0;padding:14px}table{display:block;overflow:auto}td{min-width:135px}}
@media print{nav,header{display:none}main,article{margin:0;padding:0;border:0;max-width:none}body,table{font-size:10pt;background:white}article+article{break-before:page}tr,blockquote,pre{break-inside:avoid}h1,h2{break-after:avoid}th,pre{color:black;background:#eee}@page{margin:17mm}}
"""
class Check(HTMLParser):
 def __init__(self):
  super().__init__();self.ids=[];self.links=[]
 def handle_starttag(self,tag,attrs):
  a=dict(attrs)
  if 'id' in a:self.ids.append(a['id'])
  if 'href' in a:self.links.append(a['href'])
for key,title in [('operacao','Manual de operação'),('administracao','Instalação e manutenção'),('engenharia','Arquitetura e aceitação')]:
 source=folder/(key+'.md')
 body=subprocess.check_output(['pandoc',str(source),'-f','gfm','-t','html5','--wrap=none'],encoding='utf8')
 if key=='engenharia':
  from diagramas import render
  assert '<!-- diagramas -->' in body
  body=body.replace('<!-- diagramas -->',render())
 toc=''
 for level,anchor,label in re.findall(r'<h([12]) id="([^"]+)">(.*?)</h[12]>',body):
  if level=='1':toc+=('</ul></li>' if toc else '')+'<li><a href="#'+anchor+'">'+label+'</a><ul>'
  else:toc+='<li><a href="#'+anchor+'">'+label+'</a></li>'
 assert toc
 body=body.replace('<h1 ', '</article><article><h1 ').replace('</article>','',1)
 out=f'<!doctype html><html lang="pt-PT"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>{title} · FlowGuard e OEE-Sentinel</title><style>{style}</style><body><nav id="indice"><b>FLOWGUARD / OEE-SENTINEL</b><p>{title}</p><ul>{toc}</ul></li></ul></nav><main><header>{title} · 18 dez 2026</header>{body}</article><a href="#indice">Voltar ao índice</a></main></body></html>'
 c=Check();c.feed(out)
 assert len(c.ids)==len(set(c.ids)) and all(a[1:] in c.ids for a in c.links if a.startswith('#'))
 assert '�' not in out and out.count('<article>')==out.count('</article>')
 (folder/(key+'.html')).write_text(out,encoding='utf8')
 print(key,len(c.links),'links',len(source.read_text(encoding='utf8').split()),'words')
