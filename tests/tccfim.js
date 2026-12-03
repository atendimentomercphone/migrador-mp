// Confirmar importação conclui o pedido de migração no CC (outcome concluida); 409 conta como já concluído.
const {chromium}=require('playwright');const fs=require('fs');
async function run(mode){const b=await chromium.launch();const p=await b.newPage({viewport:{width:1280,height:900}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.addInitScript(({mode})=>{
 const now=new Date().toISOString();
 const seed={'importacoes/u1':{idx:true,name:'Ian'},'importacoes/u1/itens/old':{ts:now,empresa:'Loja Teste',tipo:'clientes',tipoNome:'Clientes',arquivo:'clientes.xlsx',registros:10,ok:10,ajustados:0,atencao:0,valor:0,drive:{status:'ok',url:'https://drive.google.com/x'},importado:null,ownerId:'u1',ownerName:'Ian',ccNames:['clientes.xlsx'],cc:{storeId:'8230',actionId:'2fdb76ce-bb03-4761-8af0-d420b366cd1b',storeName:'Loja Teste',stage:'em_andamento'}}};
 const store=new Map(Object.entries(seed));const subs=[];const lsn=(prefix,fn)=>{const f=()=>{const docs=[...store.entries()].filter(([k])=>k.startsWith(prefix)&&!k.slice(prefix.length).includes('/')).map(([k,d])=>({id:k.slice(prefix.length),data:()=>d}));fn({docs,size:docs.length})};subs.push(f);f()};
 const db={doc:path=>({set:async d=>{store.set(path,d);subs.forEach(f=>f())},get:async()=>({exists:store.has(path),data:()=>store.get(path)}),delete:async()=>{store.delete(path);subs.forEach(f=>f())}}),collection:path=>({orderBy(){return this},limit(){return this},onSnapshot:fn=>{lsn(path+'/',fn);return()=>{}}})};
 const user={id:async()=>'u1',profiles:async ids=>Object.fromEntries(ids.map(i=>[i,{name:'Ian'}])),search:async()=>[],canEdit:()=>true,isOwner:()=>true};
 window.__calls=[];window.__store=store;
 const mcp={listTools:async()=>({servers:[]}),describeTool:async(s,t)=>({inputSchema:{properties:t==='slack_send_message'?{channel_id:{},message:{}}:{query:{}}}}),
  callTool:async(s,t,i)=>{window.__calls.push([t,i&&i.tool,JSON.stringify(i&&i.args||i)]);
   if(t==='retention_list_migration_requests')return {payload:{data:[]}};
   if(t==='cc_call'){const a=i.args||{};
     if(i.tool==='units_get_cc_unit')return {payload:{phoneNormalized:'11987654321'}};
     if(i.tool==='mart_get_store')return {payload:{}};
     if(i.tool==='academy_list_store_migration_files')return {payload:{data:[{id:'f1',fileName:'clientes.xlsx',migratedAt:null,fileDeletedAt:null}]}};
     if(i.tool==='retention_update_challenge_store'&&a.outcome&&mode==='409'){const e=new Error('409 loja encerrada');e.status=409;throw e}
     if(a.confirmation_token)return {payload:{}};return {payload:{status:'confirmation_required',confirmation_token:'tk1'}}}
   if(t==='enviar_mensagem')return {payload:{ticketId:555,ok:true}};
   if(t==='atualizar_ticket')return {payload:{ok:true}};
   if(t==='escrever_nota_interna')return {payload:{ok:true}};
   if(t==='search_files')return {payload:{files:[]}};
   if(t==='create_file')return {payload:{id:'x1',viewUrl:'https://drive.google.com/x1'}};
   if(t==='slack_search_channels')return {payload:{results:'#importacoes-de-dados (C0AAA) #migracoes-clientes (C0BBB)'}};
   if(t==='slack_search_users')return {content:[{text:''}]};
   if(t==='slack_send_message')return {payload:{ok:true}};
   if(t==='slack_read_channel')return {content:[{text:''}]};
   return {payload:{}}}};
 window.claude={use:async k=>({db,user,mcp,downloads:{save:async()=>({status:'saved'})}}[k]||null)}},{mode});
await p.route('**/*',r=>{const u=r.request().url();const m={'jszip.min.js':'node_modules/jszip/dist/jszip.min.js','xlsx.full.min.js':'node_modules/xlsx/dist/xlsx.full.min.js','jspdf.umd.min.js':'node_modules/jspdf/dist/jspdf.umd.min.js','jspdf.plugin.autotable.min.js':'node_modules/jspdf-autotable/dist/jspdf.plugin.autotable.min.js'};for(const k in m)if(u.includes(k))return r.fulfill({body:fs.readFileSync(m[k]),contentType:'text/javascript'});if(u.startsWith('file:'))return r.continue();r.abort()});
fs.writeFileSync('/tmp/pwcc.html','<!doctype html><html><head><meta charset=utf8></head><body>'+fs.readFileSync('painel.html','utf8')+'</body></html>');
await p.goto('file:///tmp/pwcc.html');await p.waitForTimeout(800);try{await p.click('#gateIn',{timeout:1500})}catch(e){}await p.waitForTimeout(400);
await p.fill('#empresa','Loja Teste');await p.setInputFiles('#file','/tmp/cli_cc.xlsx');await p.waitForTimeout(2500);
await p.evaluate(()=>{const S=window.__painel.S;S.ccReq={storeId:'8230',actionId:'2fdb76ce-bb03-4761-8af0-d420b366cd1b',storeName:'Loja Teste',stage:'em_andamento',requestedBy:'Fulano'};S.cc=[Object.assign({},S.ccReq,{contents:['Clientes']})]});
await p.evaluate(()=>document.querySelector('.si[data-go=exp]').click());await p.waitForTimeout(800);
const n=await p.evaluate(()=>{const b=document.querySelector('#okBtn');return b?(b.disabled?'desabilitado':'ok'):'sem botão'});
await p.evaluate(()=>document.querySelector('#okBtn').click());
for(let i=0;i<40;i++){await p.waitForTimeout(300);const busy=await p.evaluate(()=>!!(window.__painel.S.slackBusy||window.__painel.S.allBusy));if(!busy&&i>2)break}
const calls=await p.evaluate(()=>window.__calls.filter(c=>c[0]==='cc_call').map(c=>c[1]+' '+c[2]));
const crm=await p.evaluate(()=>window.__calls.filter(c=>c[0]==='enviar_mensagem'||c[0]==='atualizar_ticket'||c[0]==='escrever_nota_interna').map(c=>c[0]+' '+c[2]));
const msg=await p.evaluate(()=>window.__painel.S.slackMsg&&window.__painel.S.slackMsg.t);
const rec=await p.evaluate(()=>JSON.stringify([...window.__store.entries()].filter(([k,v])=>k.includes('/itens/')&&v.empresa==='Loja Teste'&&v.tipo==='clientes').map(([k,v])=>v.importado)));
await b.close();return {mode,n,calls,crm,msg,rec,errs}}
(async()=>{for(const m of ['ok','409']){const r=await run(m);console.log(JSON.stringify(r,null,1));
 const fim=r.calls.filter(c=>/retention_update_challenge_store/.test(c)&&/"outcome":"concluida"/.test(c));
 const conf=r.calls.filter(c=>/"stage":"conferencia"/.test(c));
 const env=r.crm.filter(c=>/^enviar_mensagem/.test(c)&&/importadas/.test(c)&&/5511987654321/.test(c)&&/"openTicket":"1"/.test(c)&&/"queueId":134/.test(c));const pend=r.crm.filter(c=>/^atualizar_ticket/.test(c)&&/"status":"pending"/.test(c)&&/"queueId":134/.test(c)&&/555/.test(c));
 const nota=r.crm.filter(c=>/^escrever_nota_interna/.test(c)&&/555/.test(c)&&/Planilhas importadas/.test(c)&&/drive\.google\.com/.test(c));
 console.log(m,'nota interna:',nota.length);if(m==='ok'&&nota[0])console.log(JSON.parse(nota[0].slice(nota[0].indexOf('{'))).body);
 console.log(m,'aviso ao cliente:',env.length,'| ticket em Aguardando:',pend.length);
 console.log(m,'chamadas de conclusão:',fim.length,'| etapa conferência:',conf.length,'| CC no registro:',/"cc":"ok"/.test(r.rec)?'ok':'FALHOU','| erros:',r.errs.length)}})();
