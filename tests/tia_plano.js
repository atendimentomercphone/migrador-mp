/* Teste da v145: IA no comando (sample simulado executando ferramentas), backup GestãoClick em zip e JSON */
const {chromium}=require('/home/claude/painel/node_modules/playwright');const fs=require('fs');const P='/home/claude/painel/';
const [zipF,jsonF,apF]=process.argv.slice(2);
(async()=>{const b=await chromium.launch();const p=await (await b.newContext({viewport:{width:1280,height:900}})).newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.addInitScript(()=>{const store=new Map();const db={doc:path=>({set:async d=>{store.set(path,d)},get:async()=>({exists:store.has(path),data:()=>store.get(path)}),delete:async()=>{}}),collection:path=>({orderBy(){return this},limit(){return this},onSnapshot:fn=>{fn({docs:[],size:0});return()=>{}}})};
 const user={id:async()=>'u1',profiles:async ids=>Object.fromEntries(ids.map(i=>[i,{name:'Ian'}])),search:async()=>[],canEdit:()=>true,isOwner:()=>true};
 window.__calls=[];window.__script=null;
 const sample=async(msgs,opt)=>{window.__calls.push(msgs[0].content.slice(0,60));const T=Object.fromEntries((opt.tools||[]).map(t=>[t.name,t]));const out=[];
   for(const [n,a] of (window.__script||[['get_state',{}]])){try{out.push([n,await T[n].execute(a)])}catch(e){out.push([n,'ERRO '+e.message])}}window.__out=out;return {text:'Plano simulado: '+out.map(x=>x[0]).join(', ')}};
 sample.limits=async()=>({tools:true});
 window.claude={use:async k=>({db,user,sample}[k]||null)}});
await p.route('**/*',r=>{const u=r.request().url();const m={'jszip.min.js':'node_modules/jszip/dist/jszip.min.js','xlsx.full.min.js':'node_modules/xlsx/dist/xlsx.full.min.js','jspdf.umd.min.js':'node_modules/jspdf/dist/jspdf.umd.min.js','jspdf.plugin.autotable.min.js':'node_modules/jspdf-autotable/dist/jspdf.plugin.autotable.min.js'};for(const k in m)if(u.includes(k))return r.fulfill({body:fs.readFileSync(P+m[k]),contentType:'text/javascript'});if(u.startsWith('file:'))return r.continue();r.abort()});
fs.writeFileSync('/tmp/pw_tp.html','<!doctype html><html><head><meta charset=utf8></head><body>'+fs.readFileSync(P+'painel.html','utf8')+'</body></html>');
await p.goto('file:///tmp/pw_tp.html');await p.waitForTimeout(800);try{await p.click('#gateIn',{timeout:2000})}catch(e){}await p.waitForTimeout(300);await p.fill('#empresa','Teste');
const ok=(c,m)=>console.log((c?'✔ ':'✘ ')+m);
// 1) zip GestãoClick
await p.evaluate(()=>{localStorage.setItem('mp_ai_auto','0')});
await p.setInputFiles('#file',zipF);await p.waitForTimeout(9000);
let q=await p.evaluate(()=>{const S=window.__painel.S;return {n:(S.queue||[]).length,names:(S.queue||[]).map(x=>x.name+':'+(x.aoa.length-1)),type:S.type,recs:S.recs.length}});
ok(q.n>=6,'backup GestãoClick vira '+q.n+' tabelas: '+q.names.join(' | '));
const iV=q.names.findIndex(x=>/^vendas/.test(x));
const v=await p.evaluate(i=>{const P=window.__painel;P.qGo(i);return new Promise(r=>setTimeout(()=>r({type:P.S.type,recs:P.S.recs.length}),4000))},iV);
ok(v.type==='vendas'&&v.recs>2500,'vendas do backup: tipo '+v.type+', '+v.recs+' vendas (chat: 2.565)');
// 2) JSON
await p.setInputFiles('#file',jsonF);await p.waitForTimeout(6000);
q=await p.evaluate(()=>{const S=window.__painel.S;return {n:(S.queue||[]).length,names:(S.queue||[]).map(x=>x.name.split(' · ').pop()+':'+(x.aoa.length-1)),type:S.type,recs:S.recs.length,h:S.headers.slice(0,12)}});
ok(q.n>=4,'JSON vira '+q.n+' tabelas: '+q.names.join(' | '));
// 3) plano da IA simulado na lista de aparelhos
await p.evaluate(()=>{localStorage.setItem('mp_ai_auto','1');window.__script=[['get_state',{}],['profile_column',{coluna:'Ativo'}],['set_type',{tipo:'produtos'}],['set_mapping',{campo:'custo',coluna:'Custo em Estoque'}],['add_column',{nome:'Tipo IA',regra:{tipo:'mapa',coluna:'Título',regex:[{padrao:'iphone|realme|samsung|poco|celular|redmi|moto',valor:'0'}],padrao:'1'}}],['set_mapping',{campo:'cls',coluna:'Tipo IA'}],['drop_rows',{coluna:'Título',regex:'^xr vermelho',motivo:'teste de filtro'}],['get_state',{}]]});
await p.setInputFiles('#file',apF);await p.waitForTimeout(7000);
const a=await p.evaluate(()=>{const S=window.__painel.S;const M=k=>S.map[k]>=0?S.headers[S.map[k]]:null;return {calls:window.__calls.length,out:(window.__out||[]).map(x=>x[0]+(typeof x[1]==='string'?' '+x[1]:'')),st:S.ai&&S.ai.status,recs:S.recs.length,custo:M('custo'),cls:M('cls'),disc:(S.postDisc||[]).filter(d=>/^IA/.test(d.why)).length,card:(document.getElementById('aiPlan')||{}).textContent||''}});
ok(a.calls>=1&&a.st==='done','IA chamada ao carregar ('+a.calls+'), plano '+a.st+': '+a.out.join(', '));
ok(a.custo==='Custo em Estoque'&&a.cls==='Tipo IA','mapeamento pela IA: custo='+a.custo+', cls='+a.cls);
ok(a.disc===1&&a.recs===983,'filtro da IA tirou '+a.disc+' linha (restam '+a.recs+')');
try{await p.evaluate(()=>{window.__painel.S.ai.notes='Relatório de aparelhos do Fone Ninja → Produtos / Estoque.\nCusto em Estoque ligado ao custo; ID do Aparelho ao SKU; Ativo = False fica com estoque 0.\nClassificação: coluna “Tipo IA” (celulares pelo nome) ligada ao tipo do produto.\nAtenção: 319 aparelhos sem IMEI e venda zerada (o relatório não traz preço).';window.__painel.S.ai.log=[];document.querySelector('[data-go=arq], .si[data-go=arq]')&&document.querySelector('.si[data-go=arq]').click()});await p.waitForTimeout(400);await p.evaluate(()=>{try{window.__painel.renderAiPlan()}catch(e){};const x=document.getElementById('aiPlan');x&&x.scrollIntoView()});await p.waitForTimeout(300);const el=await p.$('#aiPlan');if(el)await el.screenshot({path:'/tmp/ai_card.png'})}catch(e){console.log('shot',e.message)}
ok(/Plano simulado/.test(a.card),'card "Organização pela IA" mostra o resumo');
const u=await p.evaluate(()=>{const P=window.__painel;const S=P.S;document.getElementById('aiUndo').click();return new Promise(r=>setTimeout(()=>r({recs:S.recs.length,cls:S.map.cls>=0?S.headers[S.map.cls]:null,st:S.ai&&S.ai.status}),800))});
ok(u.recs===984&&u.cls!=='Tipo IA'&&u.st==='undone','Desfazer plano volta ao automático ('+u.recs+' registros, cls='+u.cls+')');
const ex=await p.evaluate(async()=>{const S=window.__painel.S;S.lotMode='unico';const by=await window.__painel.lotBytes(0);return by&&by.byteLength>1000});
ok(ex,'exporta normalmente');
console.log('errs',errs);await b.close()})();
