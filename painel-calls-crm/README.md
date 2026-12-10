# Calls de CRM (painel)

Painel das calls de CRM da Mercado Phone (terças 15h e quintas 16h): presença, funil do agendamento à call, alertas, resumo semanal e ranking de temas do suporte.

- Arquivo único: `index.html` (cópia do artefato "Calls de CRM" do claude.ai, versão 1795102525-ca2e, de 19/11/2026).
- Publicado como artefato; o GitHub guarda só o código. Para atualizar o painel no ar, é preciso republicar o artefato.
- Capacidades declaradas no artefato: assets, db (regra `temas`, escrita só admin), downloads, mcp, sample, user.
- Conectores usados: CC (Customer Center: `welcome_list_sessions`, `welcome_list_session_participants`, `welcome_update_session`, `cc_call`, `atendimento_get_conversation_insights`, `atendimento_list_conversation_insight_protocols`, `atendimento_list_protocols`, `academy_search_lessons`), Google Drive (`search_files`, `read_file_content`) e CRMPhone (`obter_mensagens_do_protocolo`).
- O nome do conector do Customer Center no código é `Customer Center`; em outra conta, ajuste a constante `CC` se o nome for diferente.
