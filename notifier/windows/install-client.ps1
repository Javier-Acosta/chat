param(
  [string]$ServerUrl = "",
  [string]$IpAddress = "",
  [int]$PollSeconds = 6,
  [switch]$StartNow
)

if ([string]::IsNullOrWhiteSpace($ServerUrl)) {
  $ServerUrl = Read-Host "URL del servidor App Chat (ejemplo: http://192.168.1.151:3000)"
}

if ([string]::IsNullOrWhiteSpace($IpAddress)) {
  $IpAddress = Read-Host "IP de esta computadora registrada en App Chat (Enter para detectar automaticamente)"
}

$installArgs = @{
  ServerUrl = $ServerUrl
  PollSeconds = $PollSeconds
}

if (-not [string]::IsNullOrWhiteSpace($IpAddress)) {
  $installArgs.IpAddress = $IpAddress
}

if ($StartNow) {
  $installArgs.StartNow = $true
}

& (Join-Path $PSScriptRoot "install-startup.ps1") @installArgs

Write-Host ""
Write-Host "Instalacion completada."
Write-Host "Log del notificador: $env:LOCALAPPDATA\AppChat\notifier.log"
Write-Host "Si no usaste -StartNow, el notificador se iniciara al volver a iniciar sesion en Windows."
