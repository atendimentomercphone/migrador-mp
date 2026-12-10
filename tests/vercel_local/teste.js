// Teste ponta a ponta do site na Vercel, simulado: login, Fila do CC, confirmar importação (Drive, Slack, CC, CRM) e banco.
// Rode: node tests/vercel_local/teste.js   (precisa de Postgres em DATABASE_URL e das libs do painel em PAINEL_NM)
const { spawn, execSync } = require('child_process'); const fs = require('fs'); const path = require('path'); const crypto = require('crypto');
const RAIZ = path.resolve(__dirname, '../..'); const NM = process.env.PAINEL_NM || '/home/claude/painel/node_modules';
const { chromium } = require(NM + '/playwright');
const { privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const env = Object.assign({}, process.env, {
  TEAM_PASSWORD: 'senha-teste', SESSION_SECRET: 'segredo-de-teste-com-32-caracteres!!', ADMIN_NAMES: 'Ian',
  CC_MCP_URL: 'http://localhost:4100/mcp/cc', CRM_MCP_URL: 'http://localhost:4100/mcp/crm', CC_MCP_TOKEN: 'cck_teste', CRM_MCP_TOKEN: 'cpk_teste',
  SLACK_BOT_TOKEN: 'xoxb-teste', SLACK_API_BASE: 'http://localhost:4100/slack/',
  GOOGLE_SERVICE_ACCOUNT_JSON: JSON.stringify({ client_email: 'sa@teste.iam.gserviceaccount.com', private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }) }),
  GOOGLE_TOKEN_URL: 'http://localhost:4100/google/token', GOOGLE_API_BASE: 'http://localhost:4100/google', DRIVE_ROOT_ID: 'PASTA_RAIZ',
  DATABASE_URL: process.env.DATABASE_URL || 'postgresql://mp:mp@localhost:5432/mp?sslmode=disable', COM_PONTE: '1' });
execSync('bash scripts/build_site.sh', { cwd: RAIZ, env, stdio: 'ignore' });
execSync(`psql "${env.DATABASE_URL}" -qc "drop table if exists mp_docs"`, { stdio: 'ignore' });
const filhos = [spawn('node', [path.join(__dirname, 'mocks.js')], { env }), spawn('node', [path.join(__dirname, 'servidor.js')], { env })];
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const libs = { 'jszip.min.js': 'jszip/dist/jszip.min.js', 'xlsx.full.min.js': 'xlsx/dist/xlsx.full.min.js', 'jspdf.umd.min.js': 'jspdf/dist/jspdf.umd.min.js', 'jspdf.plugin.autotable.min.js': 'jspdf-autotable/dist/jspdf.plugin.autotable.min.js' };
const ok = []; const conf = (cond, txt) => { ok.push((cond ? '✔ ' : '✘ ') + txt); };
(async () => {
  await espera(1200);
  try {
    // sem login a API recusa
    const r0 = await fetch('http://localhost:4000/api/mcp', { method: 'POST', body: '{}' }); conf(r0.status === 401, 'API sem login responde 401');
    const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } }); const p = await ctx.newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.route('**/*', (r) => { const u = r.request().url(); for (const k in libs) if (u.includes(k)) return r.fulfill({ body: fs.readFileSync(path.join(NM, libs[k])), contentType: 'text/javascript' }); if (u.startsWith('http://localhost')) return r.continue(); r.abort(); });
    await p.goto('http://localhost:4000/painel/'); await p.waitForSelector('form input[name=senha]', { timeout: 15000 });
    await p.fill('form input[name=nome]', 'Ian'); await p.fill('form input[name=senha]', 'errada'); await p.click('form button'); await espera(600);
    conf(/Senha incorreta/.test(await p.textContent('form [data-msg]')), 'senha errada é recusada');
    await p.fill('form input[name=senha]', 'senha-teste'); await p.click('form button'); await espera(2500);
    conf(!(await p.$('form input[name=senha]')), 'login com a senha da equipe');
    try { await p.click('#gateIn', { timeout: 1500 }); } catch (e) { }
    await espera(800);
    // Fila do CC
    await p.evaluate(() => document.querySelector('.si[data-go=cc]').click()); await espera(3000);
    const fila = await p.evaluate(() => (document.querySelector('#secCC') || {}).innerText || '');
    conf(/Loja Teste/.test(fila), 'Fila do CC carrega os pedidos do Customer Center');
    // processa e confirma
    await p.evaluate(() => document.querySelector('.si[data-go=arq]').click()); await espera(600);
    await p.fill('#empresa', 'Loja Teste'); await p.setInputFiles('#file', '/tmp/cli_cc.xlsx'); await espera(2500);
    await p.evaluate(() => { const S = window.__painel.S; S.ccReq = (S.cc || []).find((x) => x.storeId === '8230') || S.ccReq; });
    await p.evaluate(() => document.querySelector('.si[data-go=exp]').click()); await espera(800);
    await p.evaluate(() => document.querySelector('#okBtn').click());
    for (let i = 0; i < 60; i++) { await espera(500); if (await p.evaluate(() => !(window.__painel.S.allBusy || window.__painel.S.slackBusy)) && i > 4) break; }
    const msg = await p.evaluate(() => window.__painel.S.slackMsg && window.__painel.S.slackMsg.t); console.log('MENSAGEM FINAL:', msg);
    const log = await (await fetch('http://localhost:4100/log')).json();
    const tem = (f) => log.some(f);
    conf(tem((l) => l[0] === 'drive' && /upload/.test(l[1])), 'planilha enviada ao Drive (conta de serviço)');
    conf(tem((l) => l[0] === 'slack' && l[1] === 'chat.postMessage' && l[2].channel === 'C0IMPORT01'), 'aviso no Slack #importacoes-de-dados');
    conf(tem((l) => l[0] === 'slack' && l[1] === 'chat.postMessage' && l[2].channel === 'C081N6LKNFR'), 'aviso no Slack #migracoes-clientes');
    conf(tem((l) => l[0] === 'slack' && l[1] === 'reactions.add'), 'pedido marcado com ✅ no Slack');
    conf(tem((l) => l[0] === 'cc' && l[2].tool === 'academy_set_migration_file_migrated' && l[2].args.confirmation_token), 'arquivo marcado como migrado no CC (com confirmação)');
    conf(tem((l) => l[0] === 'cc' && l[2].tool === 'retention_update_challenge_store' && l[2].args.outcome === 'concluida' && l[2].args.confirmation_token), 'pedido concluído no CC');
    conf(tem((l) => l[0] === 'crm' && l[1] === 'enviar_mensagem' && l[2].queueId === 134 && /importadas/.test(l[2].body)), 'mensagem ao cliente no CRM (fila 134)');
    conf(tem((l) => l[0] === 'crm' && l[1] === 'atualizar_ticket' && l[2].status === 'pending' && l[2].ticketId === 777), 'ticket em Aguardando');
    conf(tem((l) => l[0] === 'crm' && l[1] === 'escrever_nota_interna' && l[2].ticketId === 777 && /drive\.google\.com/.test(l[2].body)), 'nota interna com link do Drive');
    // banco
    const n = execSync(`psql "${env.DATABASE_URL}" -tAc "select count(*) from mp_docs where colecao like 'importacoes/%/itens' and data->'importado' is not null"`).toString().trim();
    conf(+n >= 1, 'importação confirmada gravada no banco (' + n + ')');
    // recarrega: histórico continua (mesma sessão)
    await p.reload(); await espera(3000); try { await p.click('#gateIn', { timeout: 1500 }); } catch (e) { }
    await espera(2000);
    const h = await p.evaluate(() => window.__painel.HISTREF().filter((x) => x.importado).length);
    conf(h >= 1, 'histórico volta do banco depois de recarregar (' + h + ')');
    // ferramenta fora da lista é recusada
    const neg = await p.evaluate(() => fetch('/api/mcp', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ server: 'Customer Center', tool: 'cc_call', input: { tool: 'users_list_users', args: {} } }) }).then((r) => r.status));
    conf(neg === 403, 'rota do CC fora da lista é recusada (403)');
    // Calls de CRM abre e consulta o CC
    const p2 = await ctx.newPage(); await p2.route('**/*', (r) => r.request().url().startsWith('http://localhost') ? r.continue() : r.abort());
    await p2.goto('http://localhost:4000/calls-crm/'); await espera(4000);
    const log2 = await (await fetch('http://localhost:4100/log')).json();
    conf(log2.some((l) => l[0] === 'cc' && l[1] === 'welcome_list_sessions'), 'Calls de CRM consulta o Customer Center');
    conf(errs.length === 0, 'sem erros de JavaScript no painel' + (errs.length ? ': ' + errs.slice(0, 2).join(' | ') : ''));
    await p.screenshot({ path: '/tmp/vercel_painel.png' });
    await b.close();
  } catch (e) { ok.push('✘ erro: ' + (e && e.stack || e)); }
  console.log(ok.join('\n')); filhos.forEach((f) => f.kill()); process.exit(ok.some((x) => x.startsWith('✘')) ? 1 : 0);
})();
