// Simula a Vercel localmente: arquivos de _site/ e funções de api/ (node tests/vercel_local/servidor.js)
const http = require('http'), fs = require('fs'), path = require('path');
const RAIZ = path.resolve(__dirname, '../..'), SITE = path.join(RAIZ, '_site');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.png': 'image/png', '.css': 'text/css', '.json': 'application/json' };
const PORTA = +process.env.PORTA || 4000;
http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  // a Vercel serve atrás de HTTPS; aqui o cookie Secure não voltaria em http, então tiramos o Secure só no teste
  const set = res.setHeader.bind(res);
  res.setHeader = (k, v) => set(k, /set-cookie/i.test(k) ? String(v).replace('; Secure', '') : v);
  const m = url.pathname.match(/^\/api\/([a-z]+)$/);
  if (m) {
    const f = path.join(RAIZ, 'api', m[1] + '.js');
    if (!fs.existsSync(f)) { res.statusCode = 404; return res.end('{}'); }
    try { await require(f)(req, res); } catch (e) { res.statusCode = 500; res.end(String(e)); }
    return;
  }
  let p = path.join(SITE, decodeURIComponent(url.pathname));
  if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html');
  if (!p.startsWith(SITE) || !fs.existsSync(p)) { res.statusCode = 404; return res.end('não encontrado'); }
  res.setHeader('Content-Type', TIPOS[path.extname(p)] || 'application/octet-stream');
  fs.createReadStream(p).pipe(res);
}).listen(PORTA, () => console.log('site local em http://localhost:' + PORTA));
