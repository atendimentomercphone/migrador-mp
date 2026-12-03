// Utilidades das funções: corpo JSON, respostas e exigência de login.
const { sessao } = require('./auth');

async function corpo(req) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body;
  if (typeof req.body === 'string') { try { return JSON.parse(req.body); } catch (e) { return {}; } }
  const partes = [];
  for await (const c of req) partes.push(c);
  const t = Buffer.concat(partes).toString('utf8');
  try { return t ? JSON.parse(t) : {}; } catch (e) { return {}; }
}
function json(res, status, dados) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(dados));
}
function erro(res, e) {
  const status = (e && e.status) || 500;
  json(res, status, { error: { code: (e && e.code) || (status === 401 ? 'unauthorized' : 'server_error'), message: String((e && e.message) || e || 'erro') } });
}
function exigirLogin(req, res) {
  const s = sessao(req);
  if (!s) { json(res, 401, { error: { code: 'unauthorized', message: 'Entre com a senha da equipe.' } }); return null; }
  return s;
}
function soPost(req, res) {
  if (req.method !== 'POST') { json(res, 405, { error: { code: 'method_not_allowed', message: 'Use POST.' } }); return false; }
  return true;
}

module.exports = { corpo, json, erro, exigirLogin, soPost };
