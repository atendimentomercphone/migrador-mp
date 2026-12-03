// POST /api/db  { op: 'get'|'set'|'delete'|'list', path, data?, orderBy?, dir?, limit? }
const { corpo, json, erro, exigirLogin, soPost } = require('./_lib/http');
const db = require('./_lib/db');

module.exports = async (req, res) => {
  try {
    if (!soPost(req, res)) return;
    const s = exigirLogin(req, res); if (!s) return;
    const b = await corpo(req);
    if (b.op === 'get') return json(res, 200, await db.obter(b.path));
    if (b.op === 'set') return json(res, 200, await db.gravar(b.path, b.data, s.nome));
    if (b.op === 'delete') return json(res, 200, await db.apagar(b.path));
    if (b.op === 'list') return json(res, 200, await db.listar(b.path, b.orderBy, b.dir, b.limit));
    json(res, 400, { error: { code: 'bad_op', message: 'Operação inválida.' } });
  } catch (e) { erro(res, e); }
};
