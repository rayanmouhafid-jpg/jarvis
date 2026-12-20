# Jarvis — notas para Claude

App de escritorio (HTML/CSS/JS sin dependencias) que el usuario abre en Windows con el icono «Jarvis»
(`sistema/jarvis.vbs` → `sistema/iniciar.ps1` → servidor local `sistema/servidor.ps1` en http://localhost:8735
→ Edge en modo app). El usuario habla español: responde y escribe la interfaz en español.

## Publicar una mejora (actualización automática)
1. Haz los cambios y pruébalos (Playwright con Chromium; simula Ollama/IAs con un servidor local).
2. **Sube el número de `version.txt`** (5.1.0 → 5.1.1 cambios pequeños, 5.2.0 funciones nuevas).
3. Commit y push a **main**. Al abrir Jarvis, `iniciar.ps1` compara `version.txt` con
   raw.githubusercontent.com/rayanmouhafid-jpg/jarvis/main/version.txt, descarga el zip de main y lo instala.
   Si no cambias `version.txt`, el PC del usuario NO se actualiza.

## Reglas
- Los datos del usuario viven en el navegador (localStorage) y en su bóveda de Obsidian: nunca los borres ni los migres sin código de migración.
- `.bat`, `.ps1` y `.vbs` deben ir con saltos de línea CRLF; los `.ps1` con BOM UTF-8 (PowerShell 5.1).
- No hay PowerShell en el contenedor: revisa a mano la sintaxis de los `.ps1` (llaves/paréntesis equilibrados).
- Ejecuta el banco de pruebas (`js/pruebas.js`, Ajustes → Banco de pruebas) tras tocar instrucciones de la IA.
- Archivos principales: `js/chat.js` (instrucciones e intención), `js/ia.js` (proveedores), `js/memoria.js` (Obsidian),
  `js/voz.js`, `js/nucleo.js` (núcleo de partículas «simbionte»), `js/tema.js` (colores), `js/herramientas.js` (APIs gratis), `js/pizarra.js`.
