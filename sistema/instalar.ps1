# =============================================================================
#  INSTALAR JARVIS (Windows) — solo la primera vez
# =============================================================================
$ErrorActionPreference = 'Continue'
$sistema = Split-Path -Parent $MyInvocation.MyCommand.Path
$raiz    = Split-Path -Parent $sistema
$modelo  = 'llama3.2:3b'
$host.UI.RawUI.WindowTitle = 'Instalador de JARVIS'

function Paso($t)  { Write-Host ""; Write-Host "  >> $t" -ForegroundColor Red }
function Bien($t)  { Write-Host "     [OK] $t" -ForegroundColor Green }
function Mal($t)   { Write-Host "     [!] $t" -ForegroundColor Yellow }

function Buscar-Ollama {
  $c = Get-Command ollama.exe -ErrorAction SilentlyContinue
  if ($c) { return $c.Source }
  $p = Join-Path $env:LOCALAPPDATA 'Programs\Ollama\ollama.exe'
  if (Test-Path $p) { return $p }
  return $null
}

Write-Host ""
Write-Host "  ==========================================" -ForegroundColor Red
Write-Host "     J.A.R.V.I.S.  ·  Instalación" -ForegroundColor White
Write-Host "  ==========================================" -ForegroundColor Red

# 0) Quitar la marca "descargado de internet" para que Windows no ponga avisos
Get-ChildItem -Path $raiz -Recurse -File | Unblock-File

# 1) Ollama -------------------------------------------------------------------
Paso "Comprobando Ollama (la IA local)"
$ollama = Buscar-Ollama
if ($ollama) {
  Bien "Ollama ya está instalado."
} else {
  if (Get-Command winget.exe -ErrorAction SilentlyContinue) {
    Write-Host "     Instalando Ollama con winget..."
    winget install -e --id Ollama.Ollama --accept-source-agreements --accept-package-agreements
    $ollama = Buscar-Ollama
  }
  if (-not $ollama) {
    Write-Host "     Descargando el instalador oficial de Ollama..."
    $tmp = Join-Path $env:TEMP 'OllamaSetup.exe'
    try {
      [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
      Invoke-WebRequest -UseBasicParsing -Uri 'https://ollama.com/download/OllamaSetup.exe' -OutFile $tmp
      Start-Process -FilePath $tmp -ArgumentList '/SILENT' -Wait
    } catch { }
    $ollama = Buscar-Ollama
  }
  if (-not $ollama) {
    Mal "No se pudo instalar automáticamente. Se abre la web: instala Ollama y vuelve a ejecutar INSTALAR."
    Start-Process 'https://ollama.com/download/windows'
    exit 1
  }
  Bien "Ollama instalado."
}

# 2) Permiso para que Jarvis hable con Ollama --------------------------------
Paso "Dando permiso a Jarvis para usar Ollama"
[Environment]::SetEnvironmentVariable('OLLAMA_ORIGINS', '*', 'User')
$env:OLLAMA_ORIGINS = '*'
Bien "Permiso configurado."

# 3) Reiniciar Ollama con el permiso -----------------------------------------
Paso "Arrancando Ollama"
Get-Process -Name 'ollama app', 'ollama' -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep -Seconds 2
Start-Process -FilePath $ollama -ArgumentList 'serve' -WindowStyle Hidden
$listo = $false
for ($i = 0; $i -lt 40; $i++) {
  try { Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 -Uri 'http://127.0.0.1:11434/api/tags' | Out-Null; $listo = $true; break } catch { Start-Sleep -Milliseconds 500 }
}
if ($listo) { Bien "Ollama funcionando." } else { Mal "Ollama tarda en arrancar; sigo de todos modos." }

# 4) Modelo de IA --------------------------------------------------------------
Paso "Descargando el cerebro de Jarvis ($modelo, unos 2 GB). Puede tardar..."
& $ollama pull $modelo
if ($LASTEXITCODE -ne 0) {
  Mal "Falló la descarga del modelo. Revisa tu conexión y vuelve a ejecutar INSTALAR."
  exit 1
}
Bien "Modelo listo."

# 5) Obsidian (memoria infinita en notas) -----------------------------------
Paso "Preparando Obsidian para la memoria de Jarvis"
$boveda = Join-Path ([Environment]::GetFolderPath('MyDocuments')) 'Jarvis Memoria'
New-Item -ItemType Directory -Force -Path $boveda | Out-Null
$obsidian = Test-Path (Join-Path $env:LOCALAPPDATA 'Programs\Obsidian\Obsidian.exe')
if (-not $obsidian -and (Get-Command winget.exe -ErrorAction SilentlyContinue)) {
  winget install -e --id Obsidian.Obsidian --accept-source-agreements --accept-package-agreements
}
Bien "Bóveda creada en: $boveda"
Write-Host "     (En Jarvis: Memoria → Conectar bóveda de Obsidian → elige esa carpeta)"

# 6) Accesos directos (escritorio y menú Inicio) -----------------------------
Paso "Creando el acceso directo «Jarvis»"
$shell = New-Object -ComObject WScript.Shell
$destinos = @(
  [Environment]::GetFolderPath('Desktop'),
  (Join-Path ([Environment]::GetFolderPath('StartMenu')) 'Programs')
)
foreach ($d in $destinos) {
  $lnk = $shell.CreateShortcut((Join-Path $d 'Jarvis.lnk'))
  $lnk.TargetPath       = Join-Path $env:WINDIR 'System32\wscript.exe'
  $lnk.Arguments        = '"' + (Join-Path $sistema 'jarvis.vbs') + '"'
  $lnk.WorkingDirectory = $raiz
  $lnk.IconLocation     = (Join-Path $sistema 'jarvis.ico') + ',0'
  $lnk.Description      = 'J.A.R.V.I.S. - Asistente personal'
  $lnk.Save()
}
Bien "Acceso directo creado en el Escritorio y en el menú Inicio."

Write-Host ""
Write-Host "  ==========================================" -ForegroundColor Red
Write-Host "   LISTO. Abre Jarvis con el icono «Jarvis»" -ForegroundColor White
Write-Host "   del Escritorio o del menú Inicio." -ForegroundColor White
Write-Host ""
Write-Host "   Para la memoria infinita: en Jarvis ve a" -ForegroundColor White
Write-Host "   Memoria → Conectar bóveda → «Jarvis Memoria»" -ForegroundColor White
Write-Host "  ==========================================" -ForegroundColor Red
Start-Process -FilePath (Join-Path $env:WINDIR 'System32\wscript.exe') -ArgumentList ('"' + (Join-Path $sistema 'jarvis.vbs') + '"')
