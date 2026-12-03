#!/usr/bin/env bash
# Monta o site do GitHub Pages em _site/ a partir do repositório.
#   /            página inicial (site/index.html)
#   /painel/     Organizador Mercadophone (modo local: sem conectores do claude.ai)
#   /manual/     manual com as imagens
#   /calls-crm/  painel Calls de CRM
set -euo pipefail
cd "$(dirname "$0")/.."
python3 build.py
rm -rf _site && mkdir -p _site/painel _site/manual _site/calls-crm
HEAD='<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
{ echo "$HEAD"; cat painel.html; echo '</html>'; } > _site/painel/index.html
{ echo "$HEAD"; cat docs/manual.html; echo '</html>'; } > _site/manual/index.html
cp -r docs/img _site/manual/img
cp painel-calls-crm/index.html _site/calls-crm/index.html
cp site/index.html _site/index.html
touch _site/.nojekyll
# Na Vercel (VERCEL=1), as páginas ganham a ponte /ponte.js, que liga login, conectores e banco às funções /api.
if [ "${VERCEL:-}" = "1" ] || [ "${COM_PONTE:-}" = "1" ]; then
  cp site/ponte.js _site/ponte.js
  python3 - <<'PY'
import re
for p in ['_site/painel/index.html','_site/calls-crm/index.html']:
    s=open(p,encoding='utf-8').read()
    tag='<script src="/ponte.js"></script>'
    s=re.sub(r'(<head[^>]*>)',lambda m:m.group(1)+tag,s,count=1,flags=re.I) if re.search(r'<head[^>]*>',s,re.I) else tag+s
    open(p,'w',encoding='utf-8').write(s)
i='_site/index.html';s=open(i,encoding='utf-8').read()
s=re.sub(r'<!--SO_PAGES-->.*?<!--/SO_PAGES-->','',s,flags=re.S).replace('<!--SO_VERCEL','').replace('SO_VERCEL-->','')
s=s.replace('<span class="tag">Modo local</span>','<span class="tag ok">Completo</span>').replace('Aqui roda só no seu navegador: escolha “Continuar sem login”.','Entre com o seu nome e a senha da equipe.').replace('<span class="tag">Precisa do claude.ai</span>','<span class="tag ok">Completo</span>').replace('Os dados vêm dos conectores do claude.ai.','Dados do Customer Center, CRM Phone e Drive.')
open(i,'w',encoding='utf-8').write(s)
PY
  echo "ponte /ponte.js ligada (Vercel)"
fi
echo "site montado em _site/:"; find _site -maxdepth 2 -type f | sort
