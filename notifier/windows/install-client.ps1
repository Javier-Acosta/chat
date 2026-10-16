param(
  [string]$ServerUrl = "",
  [string]$Email = "",
  [int]$PollSeconds = 15,
  [switch]$StartNow
)

if ([string]::IsNullOrWhiteSpace($ServerUrl)) {
  $ServerUrl = Read-Host "URL de App Chat (ejemplo: https://chat.ejemplo.gob.ar)"
}
if ([string]::IsNullOrWhiteSpace($Email)) {
  $Email = Read-Host "Correo institucional del empleado"
}

$password = Read-Host "Contraseña de App Chat" -AsSecureString
$directory = Join-Path $env:LOCALAPPDATA "AppChat"
$configPath = Join-Path $directory "notifier-config.json"
New-Item -ItemType Directory -Path $directory -Force | Out-Null

@{
  email = $Email.Trim().ToLowerInvariant()
  encryptedPassword = ConvertFrom-SecureString $password
  lastSeen = (Get-Date).ToUniversalTime().ToString("o")
} | ConvertTo-Json | Set-Content -Path $configPath -Encoding UTF8

$installArgs = @{ ServerUrl = $ServerUrl.TrimEnd('/'); PollSeconds = $PollSeconds; ConfigPath = $configPath }
if ($StartNow) { $installArgs.StartNow = $true }
& (Join-Path $PSScriptRoot "install-startup.ps1") @installArgs

Write-Host ""
Write-Host "Instalación completada para $Email."
Write-Host "La contraseña se guardó cifrada para el usuario actual de Windows."
Write-Host "Log: $env:LOCALAPPDATA\AppChat\notifier.log"
