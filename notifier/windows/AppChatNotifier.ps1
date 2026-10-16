param(
  [string]$ServerUrl = "http://localhost:3000",
  [int]$PollSeconds = 15,
  [string]$ConfigPath = "",
  [string]$LogPath = ""
)

Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing

$appDirectory = Join-Path $env:LOCALAPPDATA "AppChat"
if ([string]::IsNullOrWhiteSpace($ConfigPath)) { $ConfigPath = Join-Path $appDirectory "notifier-config.json" }
if ([string]::IsNullOrWhiteSpace($LogPath)) { $LogPath = Join-Path $appDirectory "notifier.log" }
if (-not (Test-Path $appDirectory)) { New-Item -ItemType Directory -Path $appDirectory -Force | Out-Null }

function Write-NotifierLog {
  param([string]$Message)
  Add-Content -Path $LogPath -Value "$(Get-Date -Format s) $Message"
}

function Save-Config {
  param($Config)
  $Config | ConvertTo-Json | Set-Content -Path $ConfigPath -Encoding UTF8
}

function Get-PlainPassword {
  param([string]$EncryptedPassword)
  $secure = ConvertTo-SecureString $EncryptedPassword
  $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer) }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer) }
}

function Get-AccessToken {
  param($Config)
  $server = $ServerUrl.TrimEnd('/')
  $pocketBaseUrl = (Invoke-RestMethod -Uri "$server/api/notifier-config" -Method Get).pocketBaseUrl.TrimEnd('/')
  $plainPassword = Get-PlainPassword $Config.encryptedPassword
  try {
    $body = @{ identity = $Config.email; password = $plainPassword } | ConvertTo-Json
    return (Invoke-RestMethod -Uri "$pocketBaseUrl/api/collections/users/auth-with-password" -Method Post -ContentType "application/json" -Body $body).token
  } finally { $plainPassword = $null }
}

$notifyIcon = New-Object System.Windows.Forms.NotifyIcon
$notifyIcon.Icon = [System.Drawing.SystemIcons]::Information
$notifyIcon.Visible = $true
$notifyIcon.Text = "Mesa de Entrada"
$notifyIcon.add_BalloonTipClicked({ Start-Process $ServerUrl })

if (-not (Test-Path $ConfigPath)) {
  $notifyIcon.BalloonTipTitle = "Mesa de Entrada"
  $notifyIcon.BalloonTipText = "Falta la configuración. Ejecutá install-client.ps1."
  $notifyIcon.ShowBalloonTip(6000)
  Write-NotifierLog "Configuration file not found: $ConfigPath"
  exit 1
}

$config = Get-Content -Raw $ConfigPath | ConvertFrom-Json
if ([string]::IsNullOrWhiteSpace($config.lastSeen)) { $config.lastSeen = (Get-Date).ToUniversalTime().ToString("o"); Save-Config $config }
$accessToken = ""
Write-NotifierLog "Starting notifier for $($config.email). PollSeconds=$PollSeconds"

while ($true) {
  try {
    if ([string]::IsNullOrWhiteSpace($accessToken)) { $accessToken = Get-AccessToken $config }
    $since = [uri]::EscapeDataString([string]$config.lastSeen)
    $response = Invoke-RestMethod -Uri "$($ServerUrl.TrimEnd('/'))/api/notifications?since=$since" -Headers @{ Authorization = "Bearer $accessToken" }
    foreach ($message in $response.messages) {
      $text = "$($message.senderName): $($message.text)"
      if ($text.Length -gt 240) { $text = $text.Substring(0, 237) + "..." }
      $notifyIcon.BalloonTipTitle = "Nuevo mensaje de Mesa de Entrada"
      $notifyIcon.BalloonTipText = $text
      $notifyIcon.ShowBalloonTip(7000)
      $config.lastSeen = $message.created
      Save-Config $config
      Write-NotifierLog "Notification shown for message $($message.id)"
    }
  } catch {
    Write-NotifierLog "Polling error: $($_.Exception.Message)"
    $accessToken = ""
  }
  Start-Sleep -Seconds $PollSeconds
}
