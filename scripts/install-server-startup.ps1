param(
  [string]$HostName = "0.0.0.0",
  [int]$Port = 3000,
  [switch]$StartNow
)

$scriptPath = Join-Path $PSScriptRoot "start-production.ps1"
$startup = [Environment]::GetFolderPath("Startup")
$shortcutPath = Join-Path $startup "App Chat Server.lnk"
$arguments = "-ExecutionPolicy Bypass -WindowStyle Hidden -File `"$scriptPath`" -HostName `"$HostName`" -Port $Port"

$shell = New-Object -ComObject WScript.Shell
$shortcut = $shell.CreateShortcut($shortcutPath)
$shortcut.TargetPath = "powershell.exe"
$shortcut.Arguments = $arguments
$shortcut.WorkingDirectory = Resolve-Path (Join-Path $PSScriptRoot "..")
$shortcut.IconLocation = "powershell.exe,0"
$shortcut.Save()

Write-Host "Installed startup shortcut: $shortcutPath"

if ($StartNow) {
  Start-Process powershell.exe -WindowStyle Hidden -ArgumentList $arguments
  Write-Host "Started App Chat Server."
}
