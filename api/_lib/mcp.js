// Cliente MCP mínimo (Streamable HTTP) para falar com os servidores do Customer Center e do CRM Phone
// pelos mesmos endereços dos conectores do claude.ai (CC_MCP_URL e CRM_MCP_URL).
let seq = 1;

function lerSSE(texto, id) {
  let ultimo = null;
  for (const bloco of texto.split(/\r?\n\r?\n/)) {
    const dados = bloco.split(/\r?\n/).filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trimStart()).join('\n');
    if (!dados) continue;
    try { const m = JSON.parse(dados); if (m && (m.id === id || m.result || m.error)) { ultimo = m; if (m.id === id) return m; } } catch (e) { /* ignora */ }
  }
  return ultimo;
}

async function rpc(url, metodo, params, sessaoId, notificacao, extras) {
  const id = notificacao ? undefined : seq++;
  const headers = { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', 'MCP-Protocol-Version': '2025-06-18' };
  if (sessaoId) headers['Mcp-Session-Id'] = sessaoId;
  Object.assign(headers, extras || {});
  const r = await fetch(url, { method: 'POST', headers, body: JSON.stringify(Object.assign({ jsonrpc: '2.0', method: metodo }, params ? { params } : {}, notificacao ? {} : { id })) });
  const sid = r.headers.get('mcp-session-id') || sessaoId;
  if (notificacao) return { sid };
  const tipo = r.headers.get('content-type') || '';
  const texto = await r.text();
  if (!r.ok) throw Object.assign(new Error(`Servidor MCP respondeu ${r.status}: ${texto.slice(0, 300)}`), { code: r.status === 401 || r.status === 403 ? 'needs_reauth' : 'server_unavailable', status: 502 });
  const msg = tipo.includes('text/event-stream') ? lerSSE(texto, id) : JSON.parse(texto || '{}');
  if (!msg) throw Object.assign(new Error('Servidor MCP sem resposta'), { code: 'server_unavailable', status: 502 });
  if (msg.error) throw Object.assign(new Error(msg.error.message || 'erro no servidor MCP'), { code: 'tool_error', status: 400 });
  return { sid, result: msg.result };
}

// Cabeçalhos de autenticação do servidor: <PREFIXO>_MCP_TOKEN vira "Authorization: Bearer <token>";
// <PREFIXO>_MCP_HEADERS (JSON) acrescenta outros, para servidores que pedem um cabeçalho próprio.
function cabecalhos(prefixo) {
  const h = {};
  // tira espaços, quebras de linha, aspas e um "Bearer " colados junto com a chave
  const tok = String(process.env[prefixo + '_MCP_TOKEN'] || '').trim().replace(/^["']|["']$/g, '').replace(/^bearer\s+/i, '').trim();
  if (tok) h.Authorization = 'Bearer ' + tok;
  const extra = process.env[prefixo + '_MCP_HEADERS'];
  if (extra) { try { Object.assign(h, JSON.parse(extra)); } catch (e) { throw Object.assign(new Error(prefixo + '_MCP_HEADERS não é um JSON válido.'), { status: 500 }); } }
  return h;
}

async function chamarFerramenta(url, nome, argumentos, extras) {
  const ini = await rpc(url, 'initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'migrador-mp', version: '1.0' } }, null, false, extras);
  await rpc(url, 'notifications/initialized', null, ini.sid, true, extras).catch(() => {});
  const { result } = await rpc(url, 'tools/call', { name: nome, arguments: argumentos || {} }, ini.sid, false, extras);
  return result || {};
}

// Converte o resultado MCP no formato que as páginas esperam do claude.ai: { payload, content }.
function comoPayload(result) {
  const content = result.content || [];
  let payload = result.structuredContent;
  if (payload === undefined) {
    const t = content.filter((c) => c.type === 'text').map((c) => c.text).join('\n');
    try { payload = JSON.parse(t); } catch (e) { payload = t; }
  }
  if (result.isError) {
    const msg = typeof payload === 'string' ? payload : JSON.stringify(payload);
    throw Object.assign(new Error(msg.slice(0, 1000)), { code: 'tool_error', status: 400 });
  }
  return { payload, content };
}

module.exports = { chamarFerramenta, comoPayload, lerSSE, cabecalhos };
