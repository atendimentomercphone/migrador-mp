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
echo "site montado em _site/:"; find _site -maxdepth 2 -type f | sort
