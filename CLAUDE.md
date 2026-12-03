# Links oficiais (use sempre estes; não crie artefatos novos)

| O quê | Link oficial | Slug do artefato |
|---|---|---|
| Painel "Organizador Mercadophone" | https://claude.ai/artifact/V6j66zHa5G2dZdpDmkQC7G | e38c89fa-2522-4501-b367-90fa85d2393f |
| "Manual do Organizador Mercadophone" | https://claude.ai/artifact/PAJRZS5FTw8UCc37zpkvJD | b3757b65-d432-4b2f-836b-1ba82def7722 |

- Os links antigos (painel em outra conta e manual `…/artifact/9rCM85SPDDDJFyJRrBFEE9`) estão aposentados desde 03/12/2026 (v133).
- Para publicar o painel: gere `painel.html` (`python3 build.py`), envolva com `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" ...>` e republique no slug do painel. As capacidades (db, user, downloads, sample, mcp com CC - Ian, Google Drive, Slack e CRMPhone) já estão declaradas; ao usar uma ferramenta nova de conector, declare-a antes de publicar o código.
- Para publicar o manual: `docs/manual.html` (com o mesmo cabeçalho) como `index.html` e as imagens como `img/*.png`, no slug do manual.
- O botão "Abrir manual completo" do painel aponta para o link oficial do manual (constante em `src.html`).

# Repositório

Este (`atendimentomercphone/migrador-mp`) é o repositório principal do painel. Também guarda o painel Calls de CRM em `painel-calls-crm/` (artefato próprio; para atualizar o painel no ar é preciso republicar o artefato dele). O `atendimentomercphone/import_data` ficou só com o histórico.

# Site (GitHub Pages e Vercel)

- `scripts/build_site.sh` monta `_site/`; na Vercel (VERCEL=1) injeta `site/ponte.js`, que liga as páginas às funções `api/` (login por senha, conectores, banco). Detalhes e variáveis em `docs/VERCEL.md`.
- Ao usar uma ferramenta nova de conector no painel ou no Calls de CRM, libere-a também na lista de `api/mcp.js` (senão a Vercel responde 403) e rode `node tests/vercel_local/teste.js`.

# Regra do projeto: manual sempre atualizado

Sempre que o painel mudar (nova aba, regra, botão, texto, correção visível), na MESMA entrega:
1. Rodar `node tests/shots.js` (a partir de /home/claude/painel) para refazer os prints em docs/img.
2. Atualizar docs/manual.html (passo a passo, tabelas, FAQ) e a tabela "Histórico do manual" (versão, data, mudança).
3. Publicar o manual no artefato oficial do manual (slug acima, com `files` das imagens) e o painel no artefato oficial do painel.
4. Commitar src.html, painel.html, CHANGELOG.tsv e docs/ neste repositório.
