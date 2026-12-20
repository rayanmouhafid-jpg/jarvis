#!/bin/bash
# Instalador de J.A.R.V.I.S. para Linux (solo la primera vez)
set -e
MODELO="llama3.2:3b"
cd "$(dirname "$0")"
command -v ollama >/dev/null 2>&1 || curl -fsSL https://ollama.com/install.sh | sh
# Permiso para que la página de Jarvis hable con Ollama
sudo mkdir -p /etc/systemd/system/ollama.service.d
printf '[Service]\nEnvironment="OLLAMA_ORIGINS=*"\n' | sudo tee /etc/systemd/system/ollama.service.d/jarvis.conf >/dev/null
sudo systemctl daemon-reload && sudo systemctl restart ollama
sleep 3
ollama pull "$MODELO"
echo "LISTO. Abre Jarvis con ./iniciar-linux.sh"
