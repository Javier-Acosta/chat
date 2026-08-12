# App Chat Windows notifier

This is the lightweight Windows notification app for destination computers.

It polls the central web app, auto-identifies the computer by private IP, and shows a Windows balloon notification when Mesa de Entrada sends a new message.

## Run manually

```powershell
powershell.exe -ExecutionPolicy Bypass -File .\AppChatNotifier.ps1 -ServerUrl "http://localhost:3000"
```

Use `-IpAddress "192.168.0.25"` to override IP detection during testing.

## Simple install

Open:

```text
Instalar App Chat Notificador.bat
```

Or run:

```powershell
powershell.exe -ExecutionPolicy Bypass -File .\install-client.ps1 -ServerUrl "http://SERVIDOR:3000" -IpAddress "IP_DE_ESTA_PC" -StartNow
```

## Install at Windows startup

```powershell
powershell.exe -ExecutionPolicy Bypass -File .\install-startup.ps1 -ServerUrl "http://SERVIDOR:3000"
```

This creates a shortcut in the current user's Startup folder.

## Example: Homero

Run this on Homero's Windows session:

```powershell
powershell.exe -ExecutionPolicy Bypass -File .\install-client.ps1 -ServerUrl "http://192.168.1.151:3000" -IpAddress "192.168.1.201" -StartNow
```

The notifier writes a diagnostic log to:

```text
%LOCALAPPDATA%\AppChat\notifier.log
```
