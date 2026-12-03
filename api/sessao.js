// GET  /api/sessao                     → { nome, id, admin } ou 401
// POST /api/sessao { nome, senha }      → entra (cookie de 7 dias)
// POST /api/sessao { sair: true }       → sai
const { corpo, json, erro } = require('./_lib/http');
const auth = require('./_lib/auth');

const tentativas = new Map();

module.exports = async (req, res) => {
  try {
    if (req.method === 'GET') {
      const s = auth.sessao(req);
      if (!s) return json(res, 401, { error: { code: 'unauthorized', message: 'Entre com a senha da equipe.' } });
      return json(res, 200, { nome: s.nome, id: s.id, admin: auth.admins().includes(s.id) });
    }
    if (req.method !== 'POST') return json(res, 405, { error: { code: 'method_not_allowed', message: 'Use GET ou POST.' } });
    const b = await corpo(req);
    if (b.sair) { auth.fechar(res); return json(res, 200, { ok: true }); }
    const ip = String(req.headers['x-forwarded-for'] || req.socket && req.socket.remoteAddress || '').split(',')[0].trim();
    const t = tentativas.get(ip) || { n: 0, ate: 0 };
    if (t.ate > Date.now()) return json(res, 429, { error: { code: 'rate_limited', message: 'Muitas tentativas. Espere um minuto.' } });
    const nome = String(b.nome || '').trim();
    if (nome.length < 2) return json(res, 400, { error: { code: 'bad_name', message: 'Informe o seu nome.' } });
    if (!auth.senhaConfere(b.senha)) {
      t.n++; if (t.n >= 5) { t.n = 0; t.ate = Date.now() + 60e3; } tentativas.set(ip, t);
      return json(res, 401, { error: { code: 'wrong_password', message: 'Senha incorreta.' } });
    }
    tentativas.delete(ip);
    const d = auth.abrir(res, nome);
    json(res, 200, { nome: d.nome, id: d.id, admin: auth.admins().includes(d.id) });
  } catch (e) { erro(res, e); }
};
