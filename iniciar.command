#!/usr/bin/env bash
# macOS: dois cliques neste arquivo no Finder abrem o Into the 4004 no Terminal.
# Faz o mesmo que ./iniciar.sh (veja as opções com ./iniciar.sh --ajuda).
exec bash "$(dirname "$0")/iniciar.sh" "$@"
