# Site na Vercel (com integrações)

O mesmo repositório publica duas versões do site:

| Onde | Endereço | Integrações |
|---|---|---|
| GitHub Pages | https://atendimentomercphone.github.io/migrador-mp/ | Nenhuma: o painel roda só no navegador |
| Vercel | o domínio do projeto na Vercel | Login com a senha da equipe, Customer Center, CRM Phone, Slack, Google Drive e banco da equipe |

Na Vercel, o build (`scripts/build_site.sh`, chamado pelo `vercel.json`) coloca `/ponte.js` nas páginas do
painel e do Calls de CRM. A ponte cria o mesmo `window.claude.use(...)` que as páginas usam no claude.ai,
mas falando com as funções em `api/`:

| Função | O que faz |
|---|---|
| `api/sessao.js` | Login com nome + senha da equipe (cookie assinado de 7 dias) e saída |
| `api/mcp.js` | Faz o papel dos conectores. Só libera as ferramentas que as páginas usam; o resto responde 403 |
| `api/db.js` | Banco da equipe (histórico de importações, banco de erros, logo, temas do Calls) num Postgres |

## Como colocar no ar

1. Na Vercel: **Add New → Project → Import** `atendimentomercphone/migrador-mp`. Framework: **Other** (o `vercel.json` já define build e pasta).
2. Em **Storage**, crie um banco **Neon (Postgres)** e conecte ao projeto: a Vercel cria a variável `DATABASE_URL`. A tabela `mp_docs` é criada sozinha na primeira chamada.
3. Em **Settings → Environment Variables**, cadastre as variáveis abaixo (Production e Preview) e faça **Redeploy**.

| Variável | O que é |
|---|---|
| `TEAM_PASSWORD` | Senha única da equipe |
| `SESSION_SECRET` | Texto aleatório com 32+ caracteres (assina o cookie). Trocar derruba todas as sessões |
| `ADMIN_NAMES` | Nomes (separados por vírgula) que entram como gestores, ex.: `Ian` |
| `CC_MCP_URL` | Endereço do servidor MCP do Customer Center: o mesmo do conector "Customer Center" em claude.ai → Configurações → Conectores. Todas as ações no CC saem em nome dessa chave |
| `CRM_MCP_URL` | Endereço do servidor MCP do CRM Phone (o mesmo do conector "CRMPhone") |
| `CC_MCP_TOKEN` | Chave do Customer Center, se o servidor pedir autenticação (vai como `Authorization: Bearer …`). Sem ela o CC responde 401 “Não autenticado” |
| `CRM_MCP_TOKEN` | Chave da API do CRM Phone (`cpk_…`), enviada como `Authorization: Bearer …`. Sem ela o CRM responde “chave ausente” |
| `CC_MCP_HEADERS` / `CRM_MCP_HEADERS` | (opcional) JSON com outros cabeçalhos que o servidor exigir, ex.: `{"X-Api-Key":"…"}` |
| `SLACK_BOT_TOKEN` | Token `xoxb-` de um app do Slack com os escopos `channels:read`, `groups:read`, `channels:history`, `groups:history`, `chat:write`, `reactions:write`, `users:read`. Convide o bot para `#importacoes-de-dados` e `#migracoes-clientes` |
| `GOOGLE_SERVICE_ACCOUNT_JSON` | JSON inteiro da chave de uma conta de serviço do Google Cloud com a Drive API ativada |
| `DRIVE_ROOT_ID` | ID da pasta onde o painel cria "Mercadophone - Importações". Use uma pasta de um **Drive compartilhado** e adicione a conta de serviço como Administrador de conteúdo (conta de serviço não tem espaço próprio no Meu Drive) |
| `DRIVE_SHARED_ID` | (opcional) ID do Drive compartilhado, para a busca de arquivos ficar só nele |

## Diferenças em relação ao claude.ai

- Login por senha única: o nome digitado no login é o que aparece no histórico como responsável.
- Customer Center e CRM Phone usam uma conta só (as URLs acima), não o conector de cada pessoa.
- O Assistente IA (aba IA) fica desligado: precisaria de uma chave da API da Anthropic.
- O Calls de CRM só lê do Drive as anotações das reuniões que estiverem acessíveis para a conta de serviço.
- O histórico e o banco de erros começam vazios: são outro banco, separado do artefato do claude.ai.

## Teste local

```
# Postgres local em DATABASE_URL (ex.: postgresql://mp:mp@localhost:5432/mp?sslmode=disable)
node tests/vercel_local/teste.js
```

Sobe o site e as funções (`tests/vercel_local/servidor.js`) com o CC, o CRM Phone, o Slack e o Drive
simulados (`tests/vercel_local/mocks.js`) e confere login, Fila do CC, confirmação da importação (Drive,
Slack, CC, mensagem e nota no CRM), gravação no banco e o Calls de CRM.
