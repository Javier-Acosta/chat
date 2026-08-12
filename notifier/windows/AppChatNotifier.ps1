param(
  [string]$ServerUrl = "http://localhost:3000",
  [int]$PollSeconds = 6,
  [string]$IpAddress = "",
  [string]$LogPath = ""
)

Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing

$notifyIcon = New-Object System.Windows.Forms.NotifyIcon
$notifyIcon.Icon = [System.Drawing.SystemIcons]::Information
$notifyIcon.Visible = $true
$notifyIcon.Text = "App Chat"
$notifyIcon.add_BalloonTipClicked({
  Start-Process "$ServerUrl/?view=computer"
})

$logDirectory = Join-Path $env:LOCALAPPDATA "AppChat"

if ([string]::IsNullOrWhiteSpace($LogPath)) {
  $LogPath = Join-Path $logDirectory "notifier.log"
}

if (-not (Test-Path $logDirectory)) {
  New-Item -ItemType Directory -Path $logDirectory | Out-Null
}

function Write-NotifierLog {
  param([string]$Message)

  $timestamp = (Get-Date).ToString("s")
  Add-Content -Path $LogPath -Value "$timestamp $Message"
}

$lastSeen = (Get-Date).ToUniversalTime().AddMinutes(-1).ToString("o")

function Get-LocalPrivateIp {
  $candidate = Get-NetIPAddress -AddressFamily IPv4 |
    Where-Object {
      $_.IPAddress -like "10.*" -or
      $_.IPAddress -like "192.168.*" -or
      ($_.IPAddress -match "^172\.(1[6-9]|2[0-9]|3[0-1])\.")
    } |
    Select-Object -First 1

  if ($candidate) {
    return $candidate.IPAddress
  }

  return "127.0.0.1"
}

if ([string]::IsNullOrWhiteSpace($IpAddress)) {
  $IpAddress = Get-LocalPrivateIp
}

Write-NotifierLog "Starting notifier. ServerUrl=$ServerUrl IpAddress=$IpAddress PollSeconds=$PollSeconds"

while ($true) {
  try {
    $body = @{
      ipAddress = $IpAddress
      since = $lastSeen
    } | ConvertTo-Json

    $response = Invoke-RestMethod `
      -Uri "$ServerUrl/api/notification-client/poll" `
      -Method Post `
      -ContentType "application/json" `
      -Body $body

    if (-not $response.configured) {
      Write-NotifierLog "Computer not configured for IP $IpAddress"
      $notifyIcon.BalloonTipTitle = "App Chat no configurado"
      $notifyIcon.BalloonTipText = "La IP $IpAddress no esta registrada."
      $notifyIcon.ShowBalloonTip(4000)
    } else {
      Write-NotifierLog "Connected as $($response.computer.alias). Messages=$($response.messages.Count)"
      foreach ($message in $response.messages) {
        $notifyIcon.BalloonTipTitle = "Mensaje para $($response.computer.alias)"
        $notifyIcon.BalloonTipText = $message.text
        $notifyIcon.ShowBalloonTip(6000)
        $lastSeen = $message.created
      }
    }
  } catch {
    Write-NotifierLog "Error contacting $ServerUrl. $($_.Exception.Message)"
    $notifyIcon.BalloonTipTitle = "App Chat"
    $notifyIcon.BalloonTipText = "No se pudo contactar $ServerUrl."
    $notifyIcon.ShowBalloonTip(3000)
  }

  Start-Sleep -Seconds $PollSeconds
}
