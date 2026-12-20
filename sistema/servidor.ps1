# =============================================================================
#  SERVIDOR LOCAL DE JARVIS (http://localhost:8735)
#  Sirve la app al navegador. Necesario para que funcionen el micrófono, el
#  dictado por voz y los permisos (en archivos file:// el navegador los bloquea).
#  Solo escucha en este ordenador (127.0.0.1): nadie de fuera puede entrar.
# =============================================================================
param([int]$Puerto = 8735)
$ErrorActionPreference = 'Stop'
$sistema = Split-Path -Parent $MyInvocation.MyCommand.Path
$raiz    = Split-Path -Parent $sistema
$raizCompleta = [System.IO.Path]::GetFullPath($raiz)
$migracion = Join-Path $sistema 'migracion.json'
$tipos = @{
  '.html' = 'text/html; charset=utf-8'; '.css' = 'text/css; charset=utf-8'; '.js' = 'application/javascript; charset=utf-8'
  '.json' = 'application/json; charset=utf-8'; '.svg' = 'image/svg+xml'; '.png' = 'image/png'; '.jpg' = 'image/jpeg'
  '.ico' = 'image/x-icon'; '.md' = 'text/markdown; charset=utf-8'; '.mp3' = 'audio/mpeg'; '.woff2' = 'font/woff2'
}

$escucha = New-Object System.Net.Sockets.TcpListener ([System.Net.IPAddress]::Loopback), $Puerto
try { $escucha.Start() } catch { exit 0 }   # ya hay un servidor de Jarvis funcionando

function Responder($flujo, [int]$codigo, [string]$tipo, [byte[]]$datos) {
  $textos = @{ 200 = 'OK'; 204 = 'No Content'; 403 = 'Forbidden'; 404 = 'Not Found'; 405 = 'Method Not Allowed'; 502 = 'Bad Gateway' }
  $cab = "HTTP/1.1 $codigo $($textos[$codigo])`r`nContent-Type: $tipo`r`nContent-Length: $($datos.Length)`r`n" +
         "Cache-Control: no-cache`r`nAccess-Control-Allow-Origin: *`r`nConnection: close`r`n`r`n"
  $b = [System.Text.Encoding]::ASCII.GetBytes($cab)
  $flujo.Write($b, 0, $b.Length)
  if ($datos.Length) { $flujo.Write($datos, 0, $datos.Length) }
  $flujo.Flush()
}

while ($true) {
  $cliente = $escucha.AcceptTcpClient()
  try {
    $cliente.ReceiveTimeout = 5000
    $flujo = $cliente.GetStream()
    $buf = New-Object byte[] 65536
    $ms = New-Object System.IO.MemoryStream
    $finCab = -1
    do {
      $n = $flujo.Read($buf, 0, $buf.Length)
      if ($n -le 0) { break }
      $ms.Write($buf, 0, $n)
      $texto = [System.Text.Encoding]::ASCII.GetString($ms.ToArray())
      $finCab = $texto.IndexOf("`r`n`r`n")
    } while ($finCab -lt 0)
    if ($finCab -lt 0) { $cliente.Close(); continue }

    $lineas = $texto.Substring(0, $finCab) -split "`r`n"
    $partes = $lineas[0] -split ' '
    $metodo = $partes[0]
    $ruta = [Uri]::UnescapeDataString(($partes[1] -split '\?')[0])
    $largo = 0
    foreach ($l in $lineas) { if ($l -match '^(?i)Content-Length:\s*(\d+)') { $largo = [int]$Matches[1] } }

    if ($metodo -eq 'OPTIONS') { Responder $flujo 204 'text/plain' (New-Object byte[] 0) }   # (el puente /__proxy no acepta peticiones de otras webs)
    elseif ($ruta -eq '/__salud') { Responder $flujo 200 'text/plain' ([System.Text.Encoding]::ASCII.GetBytes('ok')) }
    elseif ($ruta -eq '/__migrar' -and $metodo -eq 'POST') {
      $todo = $ms.ToArray()
      while (($todo.Length - ($finCab + 4)) -lt $largo) {
        $n = $flujo.Read($buf, 0, $buf.Length); if ($n -le 0) { break }
        $ms.Write($buf, 0, $n); $todo = $ms.ToArray()
      }
      $cuerpo = New-Object byte[] $largo
      [Array]::Copy($todo, $finCab + 4, $cuerpo, 0, [Math]::Min($largo, $todo.Length - $finCab - 4))
      [System.IO.File]::WriteAllBytes($migracion, $cuerpo)
      Responder $flujo 200 'text/plain' ([System.Text.Encoding]::ASCII.GetBytes('ok'))
    }
    elseif ($ruta -eq '/__migrado') {
      if (Test-Path $migracion) { Responder $flujo 200 'application/json; charset=utf-8' ([System.IO.File]::ReadAllBytes($migracion)) }
      else { Responder $flujo 404 'text/plain' (New-Object byte[] 0) }
    }
    elseif ($ruta -eq '/__proxy') {
      # Puente hacia las IAs en internet (para las que no aceptan conexiones desde una página).
      # Solo para la propia app (cabecera X-Jarvis, que otras webs no pueden enviar) y solo a https.
      $cabeceras = @{}
      for ($k = 1; $k -lt $lineas.Length; $k++) {
        $pos = $lineas[$k].IndexOf(':')
        if ($pos -gt 0) { $cabeceras[$lineas[$k].Substring(0, $pos).Trim().ToLower()] = $lineas[$k].Substring($pos + 1).Trim() }
      }
      $destino = $cabeceras['x-jarvis-destino']
      if (-not $cabeceras['x-jarvis'] -or -not $destino -or -not $destino.StartsWith('https://')) {
        Responder $flujo 403 'text/plain' ([System.Text.Encoding]::ASCII.GetBytes('no permitido'))
      } else {
        $todo = $ms.ToArray()
        while (($todo.Length - ($finCab + 4)) -lt $largo) {
          $n = $flujo.Read($buf, 0, $buf.Length); if ($n -le 0) { break }
          $ms.Write($buf, 0, $n); $todo = $ms.ToArray()
        }
        $cuerpo = New-Object byte[] $largo
        if ($largo -gt 0) { [Array]::Copy($todo, $finCab + 4, $cuerpo, 0, [Math]::Min($largo, $todo.Length - $finCab - 4)) }
        [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
        $pet = [System.Net.HttpWebRequest]::Create($destino)
        $pet.Method = $metodo
        $pet.Timeout = 120000
        $pet.ReadWriteTimeout = 120000
        $pet.AutomaticDecompression = [System.Net.DecompressionMethods]::GZip -bor [System.Net.DecompressionMethods]::Deflate
        foreach ($nombre in @('authorization', 'xi-api-key', 'x-title', 'http-referer')) {
          if ($cabeceras[$nombre]) { $pet.Headers[$nombre] = $cabeceras[$nombre] }
        }
        if ($cabeceras['accept']) { $pet.Accept = $cabeceras['accept'] }
        if ($cabeceras['content-type']) { $pet.ContentType = $cabeceras['content-type'] }
        $resp = $null
        try {
          if ($metodo -eq 'POST') {
            $pet.ContentLength = $cuerpo.Length
            $salida = $pet.GetRequestStream(); $salida.Write($cuerpo, 0, $cuerpo.Length); $salida.Close()
          }
          $resp = $pet.GetResponse()
        } catch [System.Net.WebException] { $resp = $_.Exception.Response }
        if (-not $resp) {
          Responder $flujo 502 'text/plain' ([System.Text.Encoding]::UTF8.GetBytes('No se pudo conectar con ' + $destino))
        } else {
          $codigo = [int]$resp.StatusCode
          $tipoResp = $resp.ContentType; if (-not $tipoResp) { $tipoResp = 'application/octet-stream' }
          $cab = "HTTP/1.1 $codigo OK`r`nContent-Type: $tipoResp`r`nCache-Control: no-cache`r`nConnection: close`r`n`r`n"
          $b = [System.Text.Encoding]::ASCII.GetBytes($cab)
          $flujo.Write($b, 0, $b.Length)
          $rs = $resp.GetResponseStream()
          while (($n = $rs.Read($buf, 0, $buf.Length)) -gt 0) { $flujo.Write($buf, 0, $n); $flujo.Flush() }
          $resp.Close()
        }
      }
    }
    elseif ($metodo -ne 'GET' -and $metodo -ne 'HEAD') { Responder $flujo 405 'text/plain' (New-Object byte[] 0) }
    else {
      if ($ruta -eq '/' -or $ruta -eq '') { $ruta = '/index.html' }
      $archivo = [System.IO.Path]::GetFullPath((Join-Path $raiz ($ruta.TrimStart('/') -replace '/', '\')))
      if ($archivo.StartsWith($raizCompleta, [StringComparison]::OrdinalIgnoreCase) -and (Test-Path $archivo -PathType Leaf)) {
        $ext = [System.IO.Path]::GetExtension($archivo).ToLower()
        $tipo = $tipos[$ext]; if (-not $tipo) { $tipo = 'application/octet-stream' }
        Responder $flujo 200 $tipo ([System.IO.File]::ReadAllBytes($archivo))
      } else {
        Responder $flujo 404 'text/plain; charset=utf-8' ([System.Text.Encoding]::UTF8.GetBytes('No encontrado'))
      }
    }
  } catch { } finally { $cliente.Close() }
}
