// POST /api/mcp  { server, tool, input }  →  { payload, content }
// Faz o papel dos conectores do claude.ai para o site na Vercel. Só passam as ferramentas que o painel
// e o Calls de CRM usam (lista abaixo); qualquer outra é recusada.
const { corpo, json, erro, exigirLogin, soPost } = require('./_lib/http');
const { chamarFerramenta, comoPayload, cabecalhos } = require('./_lib/mcp');
const slack = require('./_lib/slack');
const drive = require('./_lib/drive');

const CC_DIRETAS = new Set(['cc_call', 'retention_list_migration_requests', 'welcome_list_sessions', 'welcome_list_session_participants', 'welcome_update_session', 'atendimento_get_conversation_insights', 'atendimento_list_protocols', 'atendimento_list_conversation_insight_protocols', 'academy_search_lessons']);
const CC_VIA_CALL = new Set(['units_get_cc_unit', 'mart_get_store', 'academy_list_store_migration_files', 'academy_set_migration_file_migrated', 'retention_update_challenge_store', 'welcome_dispatch_participant_message', 'welcome_get_session', 'welcome_update_participant', 'welcome_update_session', 'welcome_list_sessions', 'welcome_list_session_participants']);
const CRM = new Set(['enviar_mensagem', 'atualizar_ticket', 'escrever_nota_interna', 'obter_mensagens_do_protocolo']);

function qual(server) {
  const s = String(server || '').trim();
  if (/^cc\b/i.test(s) || /customer center/i.test(s)) return 'cc';
  if (/crm ?phone/i.test(s)) return 'crm';
  if (/slack/i.test(s)) return 'slack';
  if (/drive/i.test(s)) return 'drive';
  return null;
}
const negado = (m) => Object.assign(new Error(m), { code: 'not_in_manifest', status: 403 });
const semConector = (n) => Object.assign(new Error(n + ' não configurado neste site.'), { code: 'server_not_connected', status: 400 });

async function executar(server, tool, input) {
  const tipo = qual(server);
  if (tipo === 'cc') {
    if (!CC_DIRETAS.has(tool)) throw negado('Ferramenta do Customer Center não liberada: ' + tool);
    if (tool === 'cc_call' && !CC_VIA_CALL.has(input && input.tool)) throw negado('Rota do Customer Center não liberada: ' + (input && input.tool));
    if (!process.env.CC_MCP_URL) throw semConector('Customer Center (CC_MCP_URL)');
    return comoPayload(await chamarFerramenta(process.env.CC_MCP_URL, tool, input, cabecalhos('CC')));
  }
  if (tipo === 'crm') {
    if (!CRM.has(tool)) throw negado('Ferramenta do CRM Phone não liberada: ' + tool);
    if (!process.env.CRM_MCP_URL) throw semConector('CRM Phone (CRM_MCP_URL)');
    return comoPayload(await chamarFerramenta(process.env.CRM_MCP_URL, tool, input, cabecalhos('CRM')));
  }
  if (tipo === 'slack') return slack.executar(tool, input);
  if (tipo === 'drive') return drive.executar(tool, input);
  throw Object.assign(new Error('Conector desconhecido: ' + server), { code: 'server_not_found', status: 404 });
}

function descrever(server, tool) {
  const tipo = qual(server);
  if (tipo === 'slack') return { name: tool, inputSchema: { type: 'object', properties: slack.SCHEMAS[tool] || {} } };
  return { name: tool, inputSchema: { type: 'object', properties: {} } };
}

module.exports = async (req, res) => {
  try {
    if (!soPost(req, res)) return;
    if (!exigirLogin(req, res)) return;
    const b = await corpo(req);
    if (b.describe) return json(res, 200, descrever(b.server, b.tool));
    const r = await executar(b.server, b.tool, b.input || {});
    json(res, 200, r);
  } catch (e) { erro(res, e); }
};
module.exports.executar = executar;
module.exports.qual = qual;
