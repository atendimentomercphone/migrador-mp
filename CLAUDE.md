# Links oficiais (use sempre estes; não crie artefatos novos)

| O quê | Link oficial | Slug do artefato |
|---|---|---|
| Painel "Organizador Mercadophone" | https://claude.ai/artifact/XdyPSBdxXF7NEdCggjwwcv | f81baf63-df60-4c35-81b6-7a4c61cde36b |
| "Manual do Organizador Mercadophone" | https://claude.ai/artifact/PAJRZS5FTw8UCc37zpkvJD | b3757b65-d432-4b2f-836b-1ba82def7722 |

- O painel anterior (…/artifact/V6j66zHa5G2dZdpDmkQC7G) foi excluído; o atual foi recriado em 05/12/2026 (v135) e o banco dele (histórico de importações) começou vazio.
- Os links antigos (painel em outra conta e manual `…/artifact/9rCM85SPDDDJFyJRrBFEE9`) estão aposentados desde 03/12/2026 (v133).
- Para publicar o painel: gere `painel.html` (`python3 build.py`), envolva com `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" ...>` e republique no slug do painel. As capacidades (db, user, downloads, sample, mcp com Customer Center, Google Drive, Slack e CRMPhone) já estão declaradas; ao usar uma ferramenta nova de conector, declare-a antes de publicar o código.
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

# Regra do projeto: erro do ERP colado no chat vira regra no painel

Sempre que o usuário colar no chat um erro de importação do ERP (ex.: "O Genero deve ser M ou F", "Duplicate entry … for key 'PRIMARY'"), na MESMA entrega:
1. Corrigir a planilha que ele mandou, se houver.
2. Criar no `src.html` a regra que corrige o dado na hora de organizar (ajuste registrado em `rec.iss`) e a verificação em `bankCheck()` com o próximo código `eNN`.
3. Acrescentar o erro ao `ERR_SEED` (área, erro como aparece, causa, regra, situação "Corrigido no painel" ou "Orientação (fora do painel)" quando a causa não é da planilha, origem, data).
4. Seguir a regra "manual sempre atualizado" acima (CHANGELOG.tsv, `sync_manual.py`, tabela do Banco de erros no manual, prints, publicação dos dois artefatos e commit).

# Regra do projeto: "confirmado" no chat = importar e confirmar no painel

Combinado com o Ian em 14/12/2026: quando ele digitar **confirmado** no chat, pegar as planilhas organizadas que foram enviadas para ele naquela entrega e, no painel oficial (link acima):
1. selecionar o pedido de migração da loja (Fila do CC); se houver dúvida sobre qual loja/pedido, perguntar antes;
2. subir as planilhas da loja;
3. conferir o banco de erros (sem erro em vermelho) e clicar em **Confirmar importação**, para rodar as automações (conclui o pedido no Customer Center, mensagem ao cliente no CRM Phone + nota interna, aviso no Slack, recibo no Drive).
Sem "confirmado", não confirmar importação. Precisa de navegador conectado (Claude in Chrome ou o navegador do app); sem ele, avisar e esperar.

# Regra do projeto: pedido sem arquivo há mais de 48 h = fechar no CC

Combinado com o Ian em 18/12/2026: pedido de migração na etapa "Solicitada sem arquivo" (0 arquivos) aberto há mais de 48 horas (contadas de `requestedAt`) pode ser fechado no Customer Center sem perguntar de novo: `retention_update_challenge_store` com o `actionId` do pedido, `storeId`, `outcome: "nao_enviou_dados"` e uma `note` com a data da solicitação. Só esses; pedidos com arquivo ou em outra etapa não entram.
