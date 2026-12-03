// Documentos JSON num Postgres (Neon da Vercel ou qualquer DATABASE_URL), no mesmo modelo do
// banco dos artefatos: caminhos com segmentos pares = documento, ímpares = coleção.
const { Pool } = require('pg');

let pool = null, pronto = null;
function conexao() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!url) throw Object.assign(new Error('DATABASE_URL não configurada.'), { code: 'server_not_connected', status: 500 });
  if (!pool) pool = new Pool({ connectionString: url, max: 3, ssl: /sslmode=disable|localhost|127\.0\.0\.1/.test(url) ? false : { rejectUnauthorized: false } });
  if (!pronto) pronto = pool.query(`create table if not exists mp_docs (
      path text primary key, colecao text not null, doc_id text not null,
      data jsonb not null, atualizado_em timestamptz not null default now(), atualizado_por text);
    create index if not exists mp_docs_colecao on mp_docs (colecao);`).catch((e) => { pronto = null; throw e; });
  return pronto.then(() => pool);
}
function partes(path) {
  const segs = String(path || '').split('/').filter(Boolean);
  if (!segs.length || segs.length % 2 !== 0 || segs.some((s) => s.length > 200)) throw Object.assign(new Error('Caminho de documento inválido: ' + path), { code: 'bad_path', status: 400 });
  return { colecao: segs.slice(0, -1).join('/'), id: segs[segs.length - 1], path: segs.join('/') };
}
function colecao(path) {
  const segs = String(path || '').split('/').filter(Boolean);
  if (!segs.length || segs.length % 2 !== 1) throw Object.assign(new Error('Caminho de coleção inválido: ' + path), { code: 'bad_path', status: 400 });
  return segs.join('/');
}

async function obter(path) {
  const p = partes(path); const db = await conexao();
  const r = await db.query('select data from mp_docs where path = $1', [p.path]);
  return r.rows[0] ? { exists: true, data: r.rows[0].data } : { exists: false, data: null };
}
async function gravar(path, data, quem) {
  const p = partes(path); const db = await conexao();
  const txt = JSON.stringify(data == null ? {} : data);
  if (txt.length > 5e6) throw Object.assign(new Error('Documento grande demais (máx. 5 MB).'), { code: 'too_large', status: 413 });
  await db.query(`insert into mp_docs (path, colecao, doc_id, data, atualizado_em, atualizado_por) values ($1,$2,$3,$4::jsonb,now(),$5)
    on conflict (path) do update set data = excluded.data, atualizado_em = now(), atualizado_por = excluded.atualizado_por`, [p.path, p.colecao, p.id, txt, quem || null]);
  return { ok: true };
}
async function apagar(path) {
  const p = partes(path); const db = await conexao();
  await db.query('delete from mp_docs where path = $1', [p.path]);
  return { ok: true };
}
async function listar(path, orderBy, dir, limit) {
  const c = colecao(path); const db = await conexao();
  const lim = Math.max(1, Math.min(Number(limit) || 500, 2000));
  const campo = String(orderBy || '').replace(/[^A-Za-z0-9_]/g, '');
  const ordem = campo ? `order by data->>'${campo}' ${String(dir).toLowerCase() === 'asc' ? 'asc' : 'desc'} nulls last` : 'order by atualizado_em desc';
  const r = await db.query(`select doc_id as id, data from mp_docs where colecao = $1 ${ordem} limit ${lim}`, [c]);
  return { docs: r.rows };
}

module.exports = { obter, gravar, apagar, listar, partes, colecao };
