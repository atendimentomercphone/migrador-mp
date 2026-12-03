// Sessão por senha única da equipe: cookie assinado (HMAC) com o nome de quem entrou.
const crypto = require('crypto');

const COOKIE = 'mp_sessao';
const DIAS = 7;

function segredo() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 16) throw Object.assign(new Error('SESSION_SECRET não configurado (mínimo 16 caracteres).'), { status: 500 });
  return s;
}
const b64u = (b) => Buffer.from(b).toString('base64url');
function assinar(dados) {
  const corpo = b64u(JSON.stringify(dados));
  const mac = crypto.createHmac('sha256', segredo()).update(corpo).digest('base64url');
  return corpo + '.' + mac;
}
function ler(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [corpo, mac] = token.split('.');
  const esperado = crypto.createHmac('sha256', segredo()).update(corpo).digest('base64url');
  const a = Buffer.from(mac || ''), b = Buffer.from(esperado);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const d = JSON.parse(Buffer.from(corpo, 'base64url').toString('utf8'));
    if (!d.exp || d.exp < Date.now()) return null;
    return d;
  } catch (e) { return null; }
}
function cookies(req) {
  const out = {};
  String(req.headers.cookie || '').split(';').forEach((p) => {
    const i = p.indexOf('=');
    if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim());
  });
  return out;
}
function sessao(req) { return ler(cookies(req)[COOKIE]); }
function senhaConfere(senha) {
  const certa = process.env.TEAM_PASSWORD || '';
  if (!certa) throw Object.assign(new Error('TEAM_PASSWORD não configurada.'), { status: 500 });
  const a = crypto.createHash('sha256').update(String(senha || '')).digest();
  const b = crypto.createHash('sha256').update(certa).digest();
  return crypto.timingSafeEqual(a, b);
}
function slug(nome) {
  return String(nome || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'usuario';
}
function abrir(res, nome) {
  const d = { nome: String(nome).trim().slice(0, 60), id: slug(nome), exp: Date.now() + DIAS * 864e5 };
  res.setHeader('Set-Cookie', `${COOKIE}=${encodeURIComponent(assinar(d))}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${DIAS * 86400}`);
  return d;
}
function fechar(res) {
  res.setHeader('Set-Cookie', `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`);
}
function admins() {
  return String(process.env.ADMIN_NAMES || '').split(',').map((s) => slug(s)).filter(Boolean);
}

module.exports = { sessao, senhaConfere, abrir, fechar, slug, admins };
