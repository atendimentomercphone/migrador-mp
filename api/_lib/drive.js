// Google Drive com conta de serviço (GOOGLE_SERVICE_ACCOUNT_JSON), dentro de uma pasta de um Drive
// compartilhado (DRIVE_ROOT_ID). Imita as respostas do conector do claude.ai que o painel já lê.
const crypto = require('crypto');

let cacheToken = null;
async function token() {
  if (cacheToken && cacheToken.exp > Date.now() + 60e3) return cacheToken.v;
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  if (!raw) throw Object.assign(new Error('GOOGLE_SERVICE_ACCOUNT_JSON não configurado.'), { code: 'server_not_connected', status: 400 });
  const sa = JSON.parse(raw);
  const agora = Math.floor(Date.now() / 1000);
  const b = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const corpo = b({ alg: 'RS256', typ: 'JWT' }) + '.' + b({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/drive', aud: 'https://oauth2.googleapis.com/token', iat: agora, exp: agora + 3600 });
  const ass = crypto.createSign('RSA-SHA256').update(corpo).sign(sa.private_key, 'base64url');
  const r = await fetch(process.env.GOOGLE_TOKEN_URL || 'https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: corpo + '.' + ass }) });
  const j = await r.json();
  if (!j.access_token) throw Object.assign(new Error('Google recusou a conta de serviço: ' + JSON.stringify(j).slice(0, 200)), { code: 'needs_reauth', status: 400 });
  cacheToken = { v: j.access_token, exp: Date.now() + (j.expires_in || 3600) * 1000 };
  return cacheToken.v;
}
async function g(caminho, opts) {
  const r = await fetch((process.env.GOOGLE_API_BASE || 'https://www.googleapis.com') + caminho, Object.assign({}, opts, { headers: Object.assign({ Authorization: 'Bearer ' + (await token()) }, (opts && opts.headers) || {}) }));
  if (!r.ok) { const t = await r.text(); throw Object.assign(new Error('Google Drive ' + r.status + ': ' + t.slice(0, 300)), { code: r.status === 403 ? 'blocked_by_policy' : 'tool_error', status: 400 }); }
  return r;
}
const raiz = () => process.env.DRIVE_ROOT_ID || 'root';
const ARQ = (f) => ({ id: f.id, title: f.name, mimeType: f.mimeType, viewUrl: f.webViewLink || (f.mimeType === 'application/vnd.google-apps.folder' ? 'https://drive.google.com/drive/folders/' + f.id : 'https://drive.google.com/file/d/' + f.id + '/view'), createdTime: f.createdTime, modifiedTime: f.modifiedTime });
const CAMPOS = 'id,name,mimeType,webViewLink,createdTime,modifiedTime';

// Consulta no formato do conector ("title contains 'x' and parentId = 'y'") para a sintaxe da API v3.
function traduzir(q) {
  let s = String(q || '')
    .replace(/\btitle\b/g, 'name')
    .replace(/parentId\s*=\s*'([^']*)'/g, (_, p) => `'${p === 'root' ? raiz() : p}' in parents`);
  if (!/in parents/.test(s)) s = (s ? '(' + s + ') and ' : '') + 'trashed = false';
  else s += ' and trashed = false';
  return s;
}

async function executar(tool, inp) {
  inp = inp || {};
  if (tool === 'search_files') {
    const p = new URLSearchParams({ q: traduzir(inp.query), pageSize: String(Math.min(inp.pageSize || 20, 100)), fields: 'files(' + CAMPOS + ')', supportsAllDrives: 'true', includeItemsFromAllDrives: 'true', orderBy: 'modifiedTime desc' });
    if (process.env.DRIVE_SHARED_ID) { p.set('corpora', 'drive'); p.set('driveId', process.env.DRIVE_SHARED_ID); }
    const j = await (await g('/drive/v3/files?' + p)).json();
    return { payload: { files: (j.files || []).map(ARQ) } };
  }
  if (tool === 'create_file') {
    const pasta = inp.parentId && inp.parentId !== 'root' ? inp.parentId : raiz();
    const mime = inp.mimeType || inp.contentMimeType;
    if (mime === 'application/vnd.google-apps.folder') {
      const j = await (await g('/drive/v3/files?supportsAllDrives=true&fields=' + CAMPOS, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: inp.title, mimeType: mime, parents: [pasta] }) })).json();
      return { payload: ARQ(j) };
    }
    const conteudo = Buffer.from(inp.base64Content || inp.content || '', 'base64');
    const converter = !inp.disableConversionToGoogleType && /spreadsheetml|ms-excel|text\/csv/.test(mime || '');
    const meta = { name: inp.title, parents: [pasta] };
    if (converter) meta.mimeType = 'application/vnd.google-apps.spreadsheet';
    const fronteira = 'mp' + crypto.randomBytes(8).toString('hex');
    const corpo = Buffer.concat([
      Buffer.from(`--${fronteira}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${fronteira}\r\nContent-Type: ${mime || 'application/octet-stream'}\r\n\r\n`),
      conteudo, Buffer.from(`\r\n--${fronteira}--`)]);
    const j = await (await g('/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=' + CAMPOS, { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + fronteira }, body: corpo })).json();
    return { payload: ARQ(j) };
  }
  if (tool === 'download_file_content') {
    const r = inp.exportMimeType
      ? await g(`/drive/v3/files/${encodeURIComponent(inp.fileId)}/export?mimeType=${encodeURIComponent(inp.exportMimeType)}`)
      : await g(`/drive/v3/files/${encodeURIComponent(inp.fileId)}?alt=media&supportsAllDrives=true`);
    return { payload: { content: Buffer.from(await r.arrayBuffer()).toString('base64') } };
  }
  if (tool === 'read_file_content') {
    const meta = await (await g(`/drive/v3/files/${encodeURIComponent(inp.fileId)}?supportsAllDrives=true&fields=mimeType,name`)).json();
    const r = /google-apps\.document/.test(meta.mimeType)
      ? await g(`/drive/v3/files/${encodeURIComponent(inp.fileId)}/export?mimeType=text/plain`)
      : await g(`/drive/v3/files/${encodeURIComponent(inp.fileId)}?alt=media&supportsAllDrives=true`);
    return { payload: { title: meta.name, fileContent: await r.text() } };
  }
  throw Object.assign(new Error('Ferramenta do Drive não liberada: ' + tool), { code: 'not_in_manifest', status: 403 });
}

module.exports = { executar, traduzir };
