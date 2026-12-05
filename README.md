# Organizador Mercadophone

Repositório principal do painel de migração: `atendimentomercphone/migrador-mp` (antes em `atendimentomercphone/import_data`).

Painel de página única que organiza planilhas de clientes no padrão de importação do MercadoPhone.

- Detecta o tipo da planilha (similaridade com o modelo), padroniza nomes de produtos, valida e gera o Relatório de Validação.
- Envia os lotes ao Google Drive, avisa no Slack (#importacoes-de-dados e #migrações-clientes) e marca o arquivo como migrado no Customer Center.
- Gera o recibo de importação em PDF com a logo do MercadoPhone.
- Publicado como artefato no claude.ai; este repositório guarda o código-fonte.

## Site
- GitHub Pages (só processamento no navegador): https://atendimentomercphone.github.io/migrador-mp/
- Vercel (com login e integrações): veja `docs/VERCEL.md`

## Links oficiais
- Painel: https://claude.ai/artifact/XdyPSBdxXF7NEdCggjwwcv
- Manual: https://claude.ai/artifact/PAJRZS5FTw8UCc37zpkvJD

## Outros painéis
- `painel-calls-crm/`: painel "Calls de CRM" (veja o README da pasta), trazido do `import_data` em 03/12/2026.

## Estrutura
- `src.html`: fonte da página (edite este arquivo).
- `build.py`: gera `painel.html` injetando os modelos de `models.json`.
- `painel.html`: página final publicada.
- `tests/`: testes com Playwright (usam arquivos de exemplo em `/tmp`; ajuste os caminhos).

## Gerar
```
python3 build.py
```
A página usa os conectores Google Drive, Slack e Customer Center (CC) do claude.ai.
