# Importa as máscaras do Intel 4004 publicadas em 4004.com e gera data/masks.json e data/netlist.json.
# Uso: powershell -ExecutionPolicy Bypass -File tools\import-masks.ps1 [-Zip caminho\i400x_analyzer.zip]
# Licenças: máscaras (c) Intel Corporation, licença Creative Commons de uso não comercial da própria Intel (data/LICENSE-masks.txt);
# imagens e analisador de 4004.com e os dados gerados aqui: CC BY-NC-SA 3.0.
param([string]$Zip = '')

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$work = Join-Path ([IO.Path]::GetTempPath()) 'i4004-masks'
New-Item -ItemType Directory -Force $work | Out-Null

if (-not $Zip) {
  $Zip = Join-Path $work 'i400x_analyzer.zip'
  if (-not (Test-Path $Zip)) {
    Write-Host 'Baixando o pacote do analisador (máscaras) de www.4004.com...'
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    Invoke-WebRequest 'http://www.4004.com/assets/i400x_analyzer_20210324.zip' -OutFile $Zip -UseBasicParsing
  }
}

Add-Type -AssemblyName System.IO.Compression.FileSystem
$ext = Join-Path $work 'masks'
New-Item -ItemType Directory -Force $ext | Out-Null
$z = [IO.Compression.ZipFile]::OpenRead($Zip)
try {
  foreach ($e in $z.Entries) {
    if ($e.Name -match '^i4004-(diffusion|poly|metal|vias|contacts)\.bmp$' -or $e.Name -eq 'license.txt') {
      [IO.Compression.ZipFileExtensions]::ExtractToFile($e, (Join-Path $ext $e.Name), $true)
    }
  }
} finally { $z.Dispose() }

Add-Type -Path (Join-Path $PSScriptRoot 'MaskImporter.cs') -ReferencedAssemblies System.Drawing
$out = Join-Path $root 'data'
$sw = [Diagnostics.Stopwatch]::StartNew()
$r = [MaskImporter]::Run($ext, $out)
Copy-Item (Join-Path $ext 'license.txt') (Join-Path $out 'LICENSE-masks.txt') -Force
Write-Host $r
Write-Host ("Concluído em {0:N1} s -> {1}" -f $sw.Elapsed.TotalSeconds, $out)
