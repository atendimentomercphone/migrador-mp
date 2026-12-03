// Servidores falsos para o teste local: MCP do CC e do CRM Phone (respondendo em SSE), Slack Web API e Google Drive.
const http = require('http');
const LOG = [];
const corpo = (req) => new Promise((ok) => { let b = ''; req.on('data', (c) => b += c); req.on('end', () => ok(b)); });
let tk = 0;
function cc(tool, a) {
  if (tool === 'retention_list_migration_requests') return { data: [{ storeId: '8230', storeName: 'Loja Teste', contents: ['Clientes'], stage: 'em_andamento', stageLabel: 'Em andamento', actionId: '2fdb76ce-bb03-4761-8af0-d420b366cd1b', requestedAt: new Date(Date.now() - 864e5).toISOString(), requestedByName: 'Fulano', files: 1 }] };
  if (tool === 'cc_call') {
    const t = a.tool, x = a.args || {};
    if (t === 'units_get_cc_unit') return { phoneNormalized: '11987654321' };
    if (t === 'mart_get_store') return {};
    if (t === 'academy_list_store_migration_files') return { data: [{ id: 'f1', fileName: 'cli_cc.xlsx', migratedAt: null, fileDeletedAt: null }] };
    if (x.confirmation_token) return { ok: true };
    return { status: 'confirmation_required', confirmation_token: 'tk' + (++tk), preview: 'x' };
  }
  if (tool === 'welcome_list_sessions') return { data: [] };
  return {};
}
function crm(tool, a) {
  if (tool === 'enviar_mensagem') return { mensagem: 'ok', retorno: { id: 999, ticketId: 777, ticket: { id: 777, status: 'pending' } } };
  if (tool === 'atualizar_ticket') return { id: a.ticketId, status: a.status, queueId: a.queueId };
  if (tool === 'escrever_nota_interna') return { mensagem: 'Mensagem INTERNA' };
  return {};
}
http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x'); const b = await corpo(req);
  const fim = (st, obj, tipo) => { res.statusCode = st; res.setHeader('Content-Type', tipo || 'application/json'); res.end(typeof obj === 'string' ? obj : JSON.stringify(obj)); };
  if (url.pathname === '/log') return fim(200, LOG);
  const mm = url.pathname.match(/^\/mcp\/(cc|crm)$/);
  if (mm) {
    if (req.headers.authorization !== 'Bearer ' + (mm[1] === 'cc' ? 'cck_teste' : 'cpk_teste')) return fim(401, { error: { code: 'UNAUTHORIZED', message: 'Não autenticado' } });
    const m = JSON.parse(b || '{}');
    if (m.method === 'initialize') { res.setHeader('Mcp-Session-Id', 'sess-' + mm[1]); return fim(200, { jsonrpc: '2.0', id: m.id, result: { protocolVersion: '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: mm[1] } } }); }
    if (m.method === 'notifications/initialized') return fim(202, '');
    if (m.method === 'tools/call') {
      if (req.headers['mcp-session-id'] !== 'sess-' + mm[1]) return fim(400, { error: 'sem sessão' });
      const { name, arguments: a } = m.params; LOG.push([mm[1], name, a]);
      const out = mm[1] === 'cc' ? cc(name, a) : crm(name, a);
      return fim(200, `event: message\ndata: ${JSON.stringify({ jsonrpc: '2.0', id: m.id, result: { content: [{ type: 'text', text: JSON.stringify(out) }] } })}\n\n`, 'text/event-stream');
    }
    return fim(400, { error: 'método' });
  }
  const sm = url.pathname.match(/^\/slack\/(.+)$/);
  if (sm) {
    const meth = sm[1]; const a = b ? JSON.parse(b) : Object.fromEntries(url.searchParams); LOG.push(['slack', meth, a]);
    if (req.headers.authorization !== 'Bearer xoxb-teste') return fim(200, { ok: false, error: 'invalid_auth' });
    if (meth === 'conversations.list') return fim(200, { ok: true, channels: [{ id: 'C0IMPORT01', name: 'importacoes-de-dados' }, { id: 'C081N6LKNFR', name: 'migracoes-clientes' }] });
    if (meth === 'users.list') return fim(200, { ok: true, members: [{ id: 'U0FULANO1', real_name: 'Fulano', name: 'fulano' }] });
    if (meth === 'conversations.history') return fim(200, { ok: true, messages: [{ user: 'U1', ts: '1700000000.000100', text: 'Novo pedido de migração: Loja Teste (ID 8230)' }] });
    return fim(200, { ok: true, channel: a.channel, ts: '1700000000.000200' });
  }
  if (url.pathname === '/google/token') return fim(200, { access_token: 'ya29.teste', expires_in: 3600 });
  if (url.pathname.startsWith('/google/')) {
    if (req.headers.authorization !== 'Bearer ya29.teste') return fim(401, { error: 'auth' });
    LOG.push(['drive', req.method + ' ' + url.pathname, url.searchParams.get('q') || (b.length > 300 ? b.slice(0, 300) : b)]);
    if (req.method === 'GET') return fim(200, { files: [] });
    const id = 'drv' + LOG.length;
    const nome = (b.match(/"name":"([^"]+)"/) || [])[1] || 'x';
    return fim(200, { id, name: nome, mimeType: /folder/.test(b) ? 'application/vnd.google-apps.folder' : 'application/vnd.google-apps.spreadsheet', webViewLink: 'https://drive.google.com/x/' + id });
  }
  fim(404, { error: 'rota' });
}).listen(4100, () => console.log('mocks em http://localhost:4100'));
