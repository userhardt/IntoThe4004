#!/usr/bin/env bash
# Servidor local do Into the 4004 para Linux e macOS. Não precisa instalar nada: usa o Python 3
# que já vem no sistema (ou Ruby, PHP ou BusyBox, se não houver Python).
# Uso: ./iniciar.sh [-p PORTA] [-n]
#   -p, --porta PORTA     porta inicial (padrão 8004); se estiver ocupada, tenta as 19 seguintes
#   -n, --sem-navegador   não abre o navegador
set -u

NOME="Into the 4004"
PORTA=8004
ABRIR=1
while [ $# -gt 0 ]; do
  case "$1" in
    -p|--porta) PORTA="${2:-}"; shift 2 2>/dev/null || shift ;;
    -n|--sem-navegador) ABRIR=0; shift ;;
    -h|--ajuda) sed -n '2,6p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "Opção desconhecida: $1 (use --ajuda)" >&2; exit 1 ;;
  esac
done
case "$PORTA" in ''|*[!0-9]*) echo "Porta inválida: '$PORTA'" >&2; exit 1 ;; esac

# Serve a pasta deste script, de onde quer que ele seja chamado.
cd "$(dirname "$0")" || exit 1

# ---------------------------------------------------------------- porta livre
porta_livre() { ! (exec 3<>"/dev/tcp/127.0.0.1/$1") 2>/dev/null; }
p=$PORTA
ultima=$((PORTA + 19))
while [ "$p" -le "$ultima" ] && ! porta_livre "$p"; do p=$((p + 1)); done
if [ "$p" -gt "$ultima" ]; then echo "ERRO: nenhuma porta livre entre $PORTA e $ultima." >&2; exit 1; fi
[ "$p" -ne "$PORTA" ] && echo "Porta $PORTA ocupada; usando $p."
URL="http://localhost:$p/"

abrir_navegador() {
  [ "$ABRIR" = 1 ] || return 0
  sleep 1
  if [ "$(uname)" = Darwin ]; then open "$URL"
  elif command -v xdg-open >/dev/null 2>&1; then xdg-open "$URL" >/dev/null 2>&1
  else echo "Abra $URL no navegador."
  fi
}

# ---------------------------------------------------------------- Python 3
# Mesmo comportamento do serve.ps1 do Windows: só 127.0.0.1, sem cache, tipos certos, 404 para
# pastas e caminhos fora do projeto, e um pedido com erro não derruba o servidor.
SERVIDOR_PY='
import sys
from http.server import HTTPServer, SimpleHTTPRequestHandler
from socketserver import ThreadingMixIn

class Servidor(ThreadingMixIn, HTTPServer):
    daemon_threads = True
    def handle_error(self, request, client_address):
        pass

class Atende(SimpleHTTPRequestHandler):
    extensions_map = dict(SimpleHTTPRequestHandler.extensions_map)
    extensions_map.update({
        ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
        ".css": "text/css; charset=utf-8", ".json": "application/json", ".bin": "application/octet-stream",
        ".png": "image/png", ".svg": "image/svg+xml", ".ico": "image/x-icon",
        ".txt": "text/plain; charset=utf-8", ".md": "text/plain; charset=utf-8", "": "application/octet-stream",
    })
    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        SimpleHTTPRequestHandler.end_headers(self)
    def list_directory(self, path):
        self.send_error(404)
        return None
    def log_message(self, *args):
        pass

try:
    Servidor(("127.0.0.1", int(sys.argv[1])), Atende).serve_forever()
except KeyboardInterrupt:
    pass
'

python_ok() {
  command -v "$1" >/dev/null 2>&1 || return 1
  # No macOS sem as ferramentas de linha de comando, /usr/bin/python3 é só um atalho que abre o
  # instalador: nesse caso, pula para o próximo servidor.
  if [ "$(uname)" = Darwin ] && [ "$(command -v "$1")" = /usr/bin/python3 ] && ! xcode-select -p >/dev/null 2>&1; then return 1; fi
  "$1" -c 'import sys, http.server; sys.exit(sys.version_info < (3, 4))' >/dev/null 2>&1
}

iniciar() { echo "$NOME em $URL  (Ctrl+C para parar)"; abrir_navegador & }

for py in python3 python; do
  if python_ok "$py"; then iniciar; exec "$py" -c "$SERVIDOR_PY" "$p"; fi
done

# ---------------------------------------------------------------- alternativas
if command -v ruby >/dev/null 2>&1 && ruby -e 'require "webrick"' >/dev/null 2>&1; then
  iniciar; exec ruby -run -e httpd . --port="$p" --bind-address=127.0.0.1
fi
if command -v php >/dev/null 2>&1; then
  iniciar; exec php -S "127.0.0.1:$p" -t .
fi
if command -v busybox >/dev/null 2>&1 && busybox --list 2>/dev/null | grep -qx httpd; then
  iniciar; exec busybox httpd -f -p "127.0.0.1:$p" -h .
fi

echo "ERRO: não encontrei Python 3, Ruby, PHP nem BusyBox para servir os arquivos." >&2
echo "Instale o Python 3 (por exemplo: sudo apt install python3, ou xcode-select --install no macOS)" >&2
echo "e rode este script de novo." >&2
exit 1
