#!/bin/bash
# Instalador de J.A.R.V.I.S. para Mac (solo la primera vez)
MODELO="llama3.2:3b"
cd "$(dirname "$0")"
echo "=== J.A.R.V.I.S. · Instalación ==="

if ! command -v ollama >/dev/null 2>&1 && [ ! -d "/Applications/Ollama.app" ]; then
  if command -v brew >/dev/null 2>&1; then
    echo "Instalando Ollama con Homebrew..."
    brew install --cask ollama
  else
    echo "Descarga e instala Ollama desde la web que se va a abrir y vuelve a ejecutar este archivo."
    open "https://ollama.com/download/mac"
    read -r -p "Pulsa Enter para salir"
    exit 1
  fi
fi

# Permiso para que la página de Jarvis hable con Ollama
launchctl setenv OLLAMA_ORIGINS "*"
osascript -e 'quit app "Ollama"' >/dev/null 2>&1
sleep 2
open -a Ollama 2>/dev/null || (OLLAMA_ORIGINS="*" ollama serve >/dev/null 2>&1 &)
sleep 5

echo "Descargando el cerebro de Jarvis ($MODELO, unos 2 GB)..."
PATH="$PATH:/Applications/Ollama.app/Contents/Resources" ollama pull "$MODELO" || { echo "Falló la descarga."; exit 1; }

echo "LISTO. A partir de ahora abre Jarvis con «INICIAR JARVIS (Mac).command»."
open "index.html"
