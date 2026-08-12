param(
  [string]$HostName = "0.0.0.0",
  [int]$Port = 3000,
  [string]$LogPath = ""
)

$root = Resolve-Path (Join-Path $PSScriptRoot "..")
$logDirectory = Join-Path $root "logs"

if ([string]::IsNullOrWhiteSpace($LogPath)) {
  $LogPath = Join-Path $logDirectory "app-chat-server.log"
}

if (-not (Test-Path $logDirectory)) {
  New-Item -ItemType Directory -Path $logDirectory | Out-Null
}

Set-Location $root

Write-Host "Compilando App Chat antes de iniciar..."
npm run build

if ($LASTEXITCODE -ne 0) {
  Write-Host "La compilacion fallo. No se inicia el servidor."
  exit $LASTEXITCODE
}

Write-Host "Iniciando App Chat en http://$HostName`:$Port"
Write-Host "Log: $LogPath"

$env:HOSTNAME = $HostName
$env:PORT = "$Port"
npm run start *> $LogPath
