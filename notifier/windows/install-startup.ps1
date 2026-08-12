param(
  [string]$ServerUrl = "http://localhost:3000",
  [string]$IpAddress = "",
  [int]$PollSeconds = 6,
  [switch]$StartNow
)

$scriptPath = Join-Path $PSScriptRoot "AppChatNotifier.ps1"
$startup = [Environment]::GetFolderPath("Startup")
$shortcutPath = Join-Path $startup "App Chat Notifier.lnk"
$arguments = "-ExecutionPolicy Bypass -WindowStyle Hidden -File `"$scriptPath`" -ServerUrl `"$ServerUrl`" -PollSeconds $PollSeconds"

if (-not [string]::IsNullOrWhiteSpace($IpAddress)) {
  $arguments = "$arguments -IpAddress `"$IpAddress`""
}

$shell = New-Object -ComObject WScript.Shell
$shortcut = $shell.CreateShortcut($shortcutPath)
$shortcut.TargetPath = "powershell.exe"
$shortcut.Arguments = $arguments
$shortcut.WorkingDirectory = $PSScriptRoot
$shortcut.IconLocation = "powershell.exe,0"
$shortcut.Save()

Write-Host "Installed startup shortcut: $shortcutPath"

if ($StartNow) {
  Start-Process powershell.exe -WindowStyle Hidden -ArgumentList $arguments
  Write-Host "Started App Chat Notifier."
}
