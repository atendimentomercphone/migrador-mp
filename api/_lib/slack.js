// Slack pela Web API com um bot (SLACK_BOT_TOKEN), imitando as respostas do conector do claude.ai
// que o painel já sabe ler.
const API = process.env.SLACK_API_BASE || 'https://slack.com/api/';

async function slack(metodo, params, get) {
  const token = process.env.SLACK_BOT_TOKEN;
  if (!token) throw Object.assign(new Error('SLACK_BOT_TOKEN não configurado.'), { code: 'server_not_connected', status: 400 });
  const url = API + metodo + (get ? '?' + new URLSearchParams(params) : '');
  const r = await fetch(url, get ? { headers: { Authorization: 'Bearer ' + token } } : {
    method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json; charset=utf-8' }, body: JSON.stringify(params),
  });
  const j = await r.json().catch(() => ({}));
  if (!j.ok) {
    const code = j.error === 'ratelimited' ? 'rate_limited' : j.error === 'invalid_auth' || j.error === 'not_authed' ? 'needs_reauth' : 'tool_error';
    throw Object.assign(new Error('Slack: ' + (j.error || r.status)), { code, status: 400 });
  }
  return j;
}
const semAcento = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
// Markdown do painel (**negrito**) para o mrkdwn do Slack (*negrito*).
const mrkdwn = (t) => String(t || '').replace(/\*\*([^*\n]+)\*\*/g, '*$1*');

async function todosCanais() {
  const out = []; let cursor = '';
  for (let i = 0; i < 20; i++) {
    const j = await slack('conversations.list', { types: 'public_channel,private_channel', exclude_archived: 'true', limit: '1000', cursor }, true);
    out.push(...(j.channels || []));
    cursor = j.response_metadata && j.response_metadata.next_cursor;
    if (!cursor) break;
  }
  return out;
}

const SCHEMAS = {
  slack_search_channels: { query: { type: 'string' } },
  slack_send_message: { channel_id: { type: 'string' }, message: { type: 'string' } },
  slack_search_users: { query: { type: 'string' } },
  slack_read_channel: { channel_id: { type: 'string' }, limit: { type: 'number' } },
  slack_add_reaction: { channel_id: { type: 'string' }, message_ts: { type: 'string' }, emoji: { type: 'string' } },
};

async function executar(tool, inp) {
  inp = inp || {};
  if (tool === 'slack_search_channels') {
    const q = semAcento((inp.query || (inp.keywords || [])[0] || '').replace(/^#/, ''));
    const chs = (await todosCanais()).filter((c) => !q || semAcento(c.name).includes(q)).slice(0, 20).map((c) => ({ id: c.id, name: c.name, is_private: !!c.is_private }));
    return { payload: { channels: chs }, content: [{ type: 'text', text: chs.map((c) => `#${c.name} (${c.id})`).join('\n') }] };
  }
  if (tool === 'slack_send_message') {
    const j = await slack('chat.postMessage', { channel: inp.channel_id || inp.channel, text: mrkdwn(inp.message || inp.text), unfurl_links: false });
    return { payload: { ok: true, channel: j.channel, ts: j.ts }, content: [{ type: 'text', text: 'Mensagem enviada.' }] };
  }
  if (tool === 'slack_search_users') {
    const q = semAcento(inp.query || inp.name || ''); const users = []; let cursor = '';
    for (let i = 0; i < 10; i++) {
      const j = await slack('users.list', { limit: '1000', cursor }, true);
      users.push(...(j.members || []).filter((u) => !u.deleted && !u.is_bot));
      cursor = j.response_metadata && j.response_metadata.next_cursor; if (!cursor) break;
    }
    const hits = users.filter((u) => { const n = semAcento((u.real_name || u.profile && u.profile.real_name || u.name) + ' ' + (u.profile && u.profile.display_name || '')); return q.split(/\s+/).every((p) => n.includes(p)); }).slice(0, 10);
    return { payload: { users: hits.map((u) => ({ id: u.id, name: u.real_name || u.name })) }, content: [{ type: 'text', text: hits.map((u) => `Name: ${u.real_name || u.name}\nUser ID: ${u.id}`).join('\n\n') }] };
  }
  if (tool === 'slack_read_channel') {
    const j = await slack('conversations.history', { channel: inp.channel_id, limit: String(Math.min(inp.limit || 100, 200)) }, true);
    const text = (j.messages || []).map((m) => `=== Message from ${m.user || m.username || m.bot_id || 'desconhecido'} ===\nMessage TS: ${m.ts}\n${m.text || ''}\n`).join('\n');
    return { payload: text, content: [{ type: 'text', text }] };
  }
  if (tool === 'slack_add_reaction') {
    await slack('reactions.add', { channel: inp.channel_id, timestamp: inp.message_ts, name: String(inp.emoji || 'white_check_mark').replace(/:/g, '') }).catch((e) => { if (!/already_reacted/.test(e.message)) throw e; });
    return { payload: { ok: true }, content: [{ type: 'text', text: 'Reação adicionada.' }] };
  }
  throw Object.assign(new Error('Ferramenta do Slack não liberada: ' + tool), { code: 'not_in_manifest', status: 403 });
}

module.exports = { executar, SCHEMAS, mrkdwn };
