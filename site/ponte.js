/* Ponte do site na Vercel: fora do claude.ai, cria o window.claude.use(...) que as páginas já usam,
   falando com as funções /api (senha da equipe, conectores e banco). Dentro do claude.ai não faz nada. */
(function () {
  if (window.claude && window.claude.use) return;
  var API = '/api/';
  var sessao = null, pedindo = null;

  function post(rota, dados) {
    return fetch(API + rota, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(dados || {}) })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (r.status === 401 && rota !== 'sessao') { sessao = null; pedindo = null; }
          if (!r.ok || j.error) {
            var e = new Error((j.error && j.error.message) || ('HTTP ' + r.status));
            e.code = (j.error && j.error.code) || 'server_unavailable'; e.status = r.status; throw e;
          }
          return j;
        });
      });
  }

  /* ---------- login ---------- */
  function telaLogin(msg) {
    return new Promise(function (ok) {
      var css = 'position:fixed;inset:0;z-index:2147483647;display:grid;place-items:center;background:rgba(17,19,28,.55);backdrop-filter:blur(4px);font:16px/1.5 Inter,system-ui,sans-serif';
      var d = document.createElement('div'); d.setAttribute('style', css); d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-labelledby', 'mpLoginT');
      d.innerHTML = '<form style="background:#fff;color:#1b1f2e;border-radius:16px;padding:28px;width:min(92vw,380px);box-shadow:0 20px 60px rgba(0,0,0,.25);display:grid;gap:14px">' +
        '<div><div id="mpLoginT" style="font-size:22px;font-weight:700">Migrador MercadoPhone</div><div style="color:#5b6275;font-size:15px">Entre com o seu nome e a senha da equipe.</div></div>' +
        '<label style="display:grid;gap:4px;font-weight:600;font-size:14px">Seu nome<input name="nome" autocomplete="name" required minlength="2" style="font:inherit;padding:11px 12px;border:1px solid #d5d9e5;border-radius:10px"></label>' +
        '<label style="display:grid;gap:4px;font-weight:600;font-size:14px">Senha da equipe<input name="senha" type="password" autocomplete="current-password" required style="font:inherit;padding:11px 12px;border:1px solid #d5d9e5;border-radius:10px"></label>' +
        '<div data-msg role="alert" style="color:#a4262c;font-size:14px;min-height:1em"></div>' +
        '<button style="font:inherit;font-weight:700;padding:12px;border:0;border-radius:10px;background:#1b1f2e;color:#fff;cursor:pointer">Entrar</button></form>';
      var f = d.querySelector('form'), m = d.querySelector('[data-msg]');
      try { f.nome.value = localStorage.getItem('mp_nome') || ''; } catch (e) {}
      if (msg) m.textContent = msg;
      f.onsubmit = function (ev) {
        ev.preventDefault(); m.textContent = ''; f.querySelector('button').disabled = true;
        post('sessao', { nome: f.nome.value, senha: f.senha.value }).then(function (s) {
          try { localStorage.setItem('mp_nome', f.nome.value); } catch (e) {}
          d.remove(); ok(s);
        }).catch(function (e) { m.textContent = e.message; f.querySelector('button').disabled = false; f.senha.select(); });
      };
      d.style.setProperty('display', 'grid', 'important'); d.style.setProperty('visibility', 'visible', 'important');
      (document.body || document.documentElement).appendChild(d);
      setTimeout(function () { (f.nome.value ? f.senha : f.nome).focus(); }, 30);
    });
  }
  function garantirSessao() {
    if (sessao) return Promise.resolve(sessao);
    if (pedindo) return pedindo;
    pedindo = fetch(API + 'sessao', { credentials: 'same-origin' }).then(function (r) {
      return r.ok ? r.json() : telaLogin();
    }).catch(function () { return telaLogin('Não consegui falar com o servidor. Tente de novo.'); })
      .then(function (s) { sessao = s; selo(s); return s; });
    return pedindo;
  }
  function selo(s) {
    var b = document.createElement('div');
    b.setAttribute('style', 'position:fixed;right:12px;bottom:12px;z-index:2147483646;background:#1b1f2e;color:#fff;border-radius:99px;padding:6px 8px 6px 14px;font:13px/1.4 Inter,system-ui,sans-serif;display:flex;gap:10px;align-items:center;box-shadow:0 6px 20px rgba(0,0,0,.2)');
    b.innerHTML = '<span></span><button type="button" style="font:inherit;border:0;border-radius:99px;padding:4px 10px;background:#5a77ff;color:#fff;cursor:pointer">Sair</button>';
    b.querySelector('span').textContent = s.nome; b.style.setProperty('display', 'flex', 'important');
    b.querySelector('button').onclick = function () { post('sessao', { sair: true }).finally(function () { location.reload(); }); };
    (document.body || document.documentElement).appendChild(b);
  }

  /* ---------- conectores ---------- */
  var mcp = {
    callTool: function (server, tool, input) {
      return post('mcp', { server: server, tool: tool, input: input || {} }).catch(function (e) {
        if (e.status === 401) return garantirSessao().then(function () { return post('mcp', { server: server, tool: tool, input: input || {} }); });
        e.server = server; throw e;
      });
    },
    describeTool: function (server, tool) { return post('mcp', { describe: true, server: server, tool: tool }); },
    listTools: function () { return Promise.resolve({ servers: [] }); }
  };

  /* ---------- banco ---------- */
  var ouvintes = [];
  function avisarTodos() { ouvintes.forEach(function (o) { o(); }); }
  function snap(docs) { return { docs: docs.map(function (d) { return { id: d.id, data: function () { return d.data; } }; }), size: docs.length, empty: !docs.length }; }
  function consulta(path, ordem, dir, lim) {
    var q = {
      orderBy: function (f, d) { return consulta(path, f, d || 'asc', lim); },
      limit: function (n) { return consulta(path, ordem, dir, n); },
      where: function () { return q; },
      get: function () { return post('db', { op: 'list', path: path, orderBy: ordem, dir: dir, limit: lim }).then(function (j) { return snap(j.docs || []); }); },
      onSnapshot: function (next, falha) {
        var vivo = true, t = null;
        function rodar() { if (!vivo) return; q.get().then(function (s) { if (vivo) next(s); }).catch(function (e) { if (vivo && falha) falha(e); }); }
        rodar(); t = setInterval(rodar, 20000); ouvintes.push(rodar);
        return function () { vivo = false; clearInterval(t); ouvintes = ouvintes.filter(function (o) { return o !== rodar; }); };
      }
    };
    return q;
  }
  var db = {
    doc: function (path) {
      return {
        get: function () { return post('db', { op: 'get', path: path }).then(function (j) { return { exists: !!j.exists, id: path.split('/').pop(), data: function () { return j.data; } }; }); },
        set: function (data) { return post('db', { op: 'set', path: path, data: data }).then(function () { avisarTodos(); }); },
        update: function (data) { return this.get().then(function (s) { return post('db', { op: 'set', path: path, data: Object.assign({}, s.exists ? s.data() : {}, data) }); }).then(function () { avisarTodos(); }); },
        delete: function () { return post('db', { op: 'delete', path: path }).then(function () { avisarTodos(); }); }
      };
    },
    collection: function (path) { var c = consulta(path); c.doc = function (id) { return db.doc(path + '/' + id); }; return c; }
  };

  /* ---------- usuário ---------- */
  function usuario(s) {
    var titulo = function (id) { return String(id || '').split('-').map(function (p) { return p.charAt(0).toUpperCase() + p.slice(1); }).join(' '); };
    return {
      id: function () { return Promise.resolve(s.id); },
      profiles: function (ids) { var o = {}; (ids || []).forEach(function (i) { o[i] = { name: i === s.id ? s.nome : titulo(i) }; }); return Promise.resolve(o); },
      search: function () { return Promise.resolve([]); },
      canEdit: function () { return true; },
      isOwner: function () { return !!s.admin; }
    };
  }

  /* ---------- downloads ---------- */
  var downloads = {
    save: function (r) {
      return Promise.resolve(r.data).then(function (data) {
        var blob = data instanceof Blob ? data : new Blob([data], { type: r.mimeType || 'application/octet-stream' });
        var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = r.filename || 'arquivo';
        document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
        return { status: 'saved' };
      });
    }
  };

  window.claude = {
    use: function (nome) {
      if (nome === 'downloads') return Promise.resolve(downloads);
      if (nome === 'mcp') return garantirSessao().then(function () { return mcp; });
      if (nome === 'db') return garantirSessao().then(function () { return db; });
      if (nome === 'user') return garantirSessao().then(function (s) { return usuario(s); });
      return Promise.resolve(null);
    }
  };
})();
