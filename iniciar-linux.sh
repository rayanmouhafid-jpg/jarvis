#!/bin/bash
cd "$(dirname "$0")"
curl -s -o /dev/null http://localhost:11434/api/tags || { (OLLAMA_ORIGINS="*" ollama serve >/dev/null 2>&1 &); sleep 4; }
xdg-open index.html
