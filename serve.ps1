# Servidor HTTP estático mínimo (sem dependências) para o Into the 4004.
# Uso:  powershell -ExecutionPolicy Bypass -File serve.ps1 [-Port 8004] [-NoBrowser]
param([int]$Port = 8004, [switch]$NoBrowser)

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
# Prefixo com separador: impede que uma pasta vizinha de nome parecido (ex.: IntoThe4004-copia) seja servida.
$rootPrefix = $root.TrimEnd('\', '/') + [IO.Path]::DirectorySeparatorChar
$mime = @{
  '.html' = 'text/html; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'; '.css' = 'text/css; charset=utf-8'
  '.json' = 'application/json'; '.png' = 'image/png'; '.svg' = 'image/svg+xml'; '.ico' = 'image/x-icon'; '.md' = 'text/plain; charset=utf-8'; '.txt' = 'text/plain; charset=utf-8'
}
# Se a porta estiver ocupada, tenta as 19 seguintes.
$listener = $null
for ($p = $Port; $p -lt $Port + 20; $p++) {
  $l = New-Object System.Net.HttpListener
  $l.Prefixes.Add("http://localhost:$p/")
  try { $l.Start(); $listener = $l; break } catch { $l.Close() }
}
if (-not $listener) { Write-Host "ERRO: nenhuma porta livre entre $Port e $($Port + 19)." -ForegroundColor Red; exit 1 }
if ($p -ne $Port) { Write-Host "Porta $Port ocupada; usando $p." -ForegroundColor Yellow }
$Port = $p
Write-Host "Into the 4004 em http://localhost:$Port/  (Ctrl+C para parar)"
if (-not $NoBrowser) { Start-Process "http://localhost:$Port/" }
try {
  while ($listener.IsListening) {
    $ctx = $listener.GetContext()
    $res = $ctx.Response
    try {
      $path = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath.TrimStart('/'))
      if ($path -eq '') { $path = 'index.html' }
      $file = [IO.Path]::GetFullPath((Join-Path $root $path))
      if ($file.StartsWith($rootPrefix, [StringComparison]::OrdinalIgnoreCase) -and (Test-Path $file -PathType Leaf)) {
        $bytes = [IO.File]::ReadAllBytes($file)
        $ext = [IO.Path]::GetExtension($file).ToLower()
        $res.ContentType = if ($mime.ContainsKey($ext)) { $mime[$ext] } else { 'application/octet-stream' }
        $res.Headers.Add('Cache-Control', 'no-cache')
        $res.ContentLength64 = $bytes.Length
        if ($ctx.Request.HttpMethod -ne 'HEAD') { $res.OutputStream.Write($bytes, 0, $bytes.Length) }
      } else {
        $res.StatusCode = 404
      }
    } catch {
      # Uma requisição com erro (ex.: o navegador cancelou o download) não derruba o servidor.
    } finally {
      try { $res.Close() } catch {}
    }
  }
} finally { $listener.Stop() }
