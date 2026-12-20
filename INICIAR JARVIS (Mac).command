#!/bin/bash
cd "$(dirname "$0")"
launchctl setenv OLLAMA_ORIGINS "*"
if ! curl -s -o /dev/null http://localhost:11434/api/tags; then
  open -a Ollama 2>/dev/null || (OLLAMA_ORIGINS="*" ollama serve >/dev/null 2>&1 &)
  sleep 4
fi
open "index.html"
