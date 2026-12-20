# =============================================================================
#  INICIAR JARVIS (Windows)
#  1) Comprueba que Ollama está instalado y funcionando CON permiso para Jarvis
#  2) Si no, lo reinicia con el permiso (OLLAMA_ORIGINS=*)
#  3) Arranca el servidor local y abre Jarvis como aplicación (ventana propia)
# =============================================================================
param([switch]$Diagnostico)
$ErrorActionPreference = 'SilentlyContinue'
$sistema = Split-Path -Parent $MyInvocation.MyCommand.Path
$raiz    = Split-Path -Parent $sistema
$env:OLLAMA_ORIGINS = '*'
Add-Type -AssemblyName System.Windows.Forms

# Registro de arranque (sistema\registro.txt) y modo diagnóstico visible
$registro = Join-Path $sistema 'registro.txt'
"=== Arranque de Jarvis: $(Get-Date) ===" | Set-Content -Path $registro -Encoding UTF8
function Paso($texto) {
  "$(Get-Date -Format 'HH:mm:ss')  $texto" | Add-Content -Path $registro -Encoding UTF8
  if ($Diagnostico) { Write-Host "  >> $texto" -ForegroundColor Cyan }
}
function Fallo($texto) {
  Paso "ERROR: $texto"
  [System.Windows.Forms.MessageBox]::Show("Jarvis no pudo arrancar:`n`n$texto`n`nEjecuta «DIAGNOSTICO (Windows).bat» y mándale una captura a Claude.", "Jarvis") | Out-Null
  if ($Diagnostico) { Read-Host "Pulsa Enter para cerrar" }
  exit 1
}
trap { Fallo "$_" }
Paso "Carpeta de Jarvis: $raiz"
if (-not (Test-Path (Join-Path $raiz 'index.html'))) { Fallo "No encuentro index.html en $raiz. ¿Has descomprimido el zip completo?" }
# Quita la marca «descargado de internet» de los archivos (tras actualizar desde un zip)
Get-ChildItem -Path $raiz -Recurse -File -ErrorAction SilentlyContinue | Unblock-File -ErrorAction SilentlyContinue

function Buscar-Ollama {
  $c = Get-Command ollama.exe -ErrorAction SilentlyContinue
  if ($c) { return $c.Source }
  $p = Join-Path $env:LOCALAPPDATA 'Programs\Ollama\ollama.exe'
  if (Test-Path $p) { return $p }
  return $null
}

# Devuelve $true si Ollama responde Y deja que Jarvis le hable (cabecera CORS)
function Ollama-Listo {
  if (Get-Command curl.exe -ErrorAction SilentlyContinue) {
    $r = & curl.exe -s -m 3 -D - -o NUL -H "Origin: null" "http://127.0.0.1:11434/api/tags" 2>$null
    return [bool]($r -match 'Access-Control-Allow-Origin')
  }
  try {
    $w = Invoke-WebRequest -UseBasicParsing -TimeoutSec 3 -Uri "http://127.0.0.1:11434/api/tags" -Headers @{ Origin = 'null' }
    return [bool]$w.Headers['Access-Control-Allow-Origin']
  } catch { return $false }
}

$ollama = Buscar-Ollama
Paso "Ollama: $ollama"
if (-not $ollama) {
  [System.Windows.Forms.MessageBox]::Show("Ollama no está instalado todavía.`nVoy a abrir el instalador de Jarvis.", "Jarvis") | Out-Null
  Start-Process -FilePath (Join-Path $raiz 'INSTALAR (Windows).bat')
  exit
}

if (Ollama-Listo) { Paso "Ollama ya estaba funcionando con permiso" }
if (-not (Ollama-Listo)) {
  Paso "Reiniciando Ollama con permiso para Jarvis"
  # Ollama apagado o arrancado sin permiso: se reinicia con el permiso puesto
  Get-Process -Name 'ollama app', 'ollama' -ErrorAction SilentlyContinue | Stop-Process -Force
  Start-Sleep -Seconds 2
  Start-Process -FilePath $ollama -ArgumentList 'serve' -WindowStyle Hidden
  for ($i = 0; $i -lt 40; $i++) {
    if (Ollama-Listo) { break }
    Start-Sleep -Milliseconds 500
  }
}


# --- Actualización automática desde GitHub -----------------------------------
function Actualizar-Jarvis {
  $cfg = Join-Path $sistema 'actualizar.json'
  if (-not (Test-Path $cfg)) { return }
  $c = Get-Content $cfg -Raw -Encoding UTF8 | ConvertFrom-Json
  if (-not $c.repo) { Paso "Actualizaciones automáticas: sin repositorio configurado"; return }
  $rama = if ($c.rama) { $c.rama } else { 'main' }
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
  $local = ''
  if (Test-Path (Join-Path $raiz 'version.txt')) { $local = (Get-Content (Join-Path $raiz 'version.txt') -Raw).Trim() }
  try {
    $remota = (Invoke-WebRequest -UseBasicParsing -TimeoutSec 6 -Uri "https://raw.githubusercontent.com/$($c.repo)/$rama/version.txt?t=$(Get-Random)").Content.Trim()
  } catch { Paso "Sin conexión con GitHub: sigo con la versión $local"; return }
  if (-not $remota -or $remota -eq $local) { Paso "Jarvis está al día ($local)"; return }
  Paso "Actualizando Jarvis: $local -> $remota"
  $zip = Join-Path $env:TEMP 'jarvis-actualizacion.zip'
  $dest = Join-Path $env:TEMP 'jarvis-actualizacion'
  Invoke-WebRequest -UseBasicParsing -TimeoutSec 120 -Uri "https://codeload.github.com/$($c.repo)/zip/refs/heads/$rama" -OutFile $zip
  Remove-Item $dest -Recurse -Force -ErrorAction SilentlyContinue
  Expand-Archive -Path $zip -DestinationPath $dest -Force
  $carpeta = Get-ChildItem $dest -Directory | Select-Object -First 1
  $origen = $carpeta.FullName
  if (Test-Path (Join-Path $origen 'jarvis\index.html')) { $origen = Join-Path $origen 'jarvis' }
  if (-not (Test-Path (Join-Path $origen 'index.html'))) { Paso "La descarga no parece Jarvis; no se actualiza"; return }
  # Se para el servidor antiguo para que arranque el nuevo
  Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" | Where-Object { $_.CommandLine -like '*servidor.ps1*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
  Copy-Item -Path (Join-Path $origen '*') -Destination $raiz -Recurse -Force
  Get-ChildItem -Path $raiz -Recurse -File | Unblock-File
  Paso "Jarvis actualizado a la versión $remota"
}
try { Actualizar-Jarvis } catch { Paso "AVISO: no se pudo actualizar ($_); sigo con la versión actual" }

# --- Servidor local (necesario para el micrófono y la voz) ---------------------
$puerto = 8735
function Servidor-Listo {
  try { $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 -Uri "http://127.0.0.1:$puerto/__salud"; return $r.StatusCode -eq 200 } catch { return $false }
}
if (-not (Servidor-Listo)) {
  Start-Process -FilePath 'powershell.exe' -WindowStyle Hidden -ArgumentList @(
    '-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', ('"' + (Join-Path $sistema 'servidor.ps1') + '"')
  )
  for ($i = 0; $i -lt 30; $i++) { if (Servidor-Listo) { break }; Start-Sleep -Milliseconds 300 }
}
if (Servidor-Listo) { Paso "Servidor local listo en http://localhost:$puerto" } else { Paso "AVISO: el servidor local no arrancó; abro Jarvis como archivo (sin micrófono)" }

# Ventana propia de Jarvis (modo aplicación de Edge o Chrome, con perfil separado)
$candidatos = @(
  (Join-Path ${env:ProgramFiles(x86)} 'Microsoft\Edge\Application\msedge.exe'),
  (Join-Path $env:ProgramFiles 'Microsoft\Edge\Application\msedge.exe'),
  (Join-Path $env:LOCALAPPDATA 'Google\Chrome\Application\chrome.exe'),
  (Join-Path $env:ProgramFiles 'Google\Chrome\Application\chrome.exe'),
  (Join-Path ${env:ProgramFiles(x86)} 'Google\Chrome\Application\chrome.exe')
)
$navegador = $candidatos | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
$url = "http://localhost:$puerto/index.html"
# La primera vez tras actualizar, se traen los datos de la versión anterior
$marca = Join-Path $sistema '.migrado'
if (-not (Test-Path $marca)) {
  $url = ([System.Uri](Join-Path $sistema 'migrar.html')).AbsoluteUri
  New-Item -ItemType File -Force -Path $marca | Out-Null
}
if (-not (Servidor-Listo)) { $url = ([System.Uri](Join-Path $raiz 'index.html')).AbsoluteUri }
$perfil = Join-Path $env:LOCALAPPDATA 'JarvisApp'

Paso "Navegador: $navegador"
Paso "Abriendo: $url"
if ($navegador) {
  Start-Process -FilePath $navegador -ArgumentList @(
    "--app=`"$url`"",
    "--user-data-dir=`"$perfil`"",
    "--window-size=1400,900",
    "--no-first-run",
    "--no-default-browser-check"
  )
} else {
  Start-Process $url
}
Paso "Jarvis abierto"
if ($Diagnostico) { Write-Host ""; Write-Host "  Todo bien. Si la ventana de Jarvis no aparece, manda una captura de esto a Claude." -ForegroundColor Green; Read-Host "Pulsa Enter para cerrar" }
