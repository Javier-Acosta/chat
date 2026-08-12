# Operacion local

## Servidor central

En la computadora que hace de servidor:

```powershell
npm run build
powershell.exe -ExecutionPolicy Bypass -File .\scripts\start-production.ps1 -HostName "0.0.0.0" -Port 3000
```

Para dejarlo configurado al iniciar Windows:

```powershell
powershell.exe -ExecutionPolicy Bypass -File .\scripts\install-server-startup.ps1 -HostName "0.0.0.0" -Port 3000 -StartNow
```

El log queda en:

```text
logs\app-chat-server.log
```

La URL LAN actual es:

```text
http://192.168.1.151:3000
```

## Computadoras destino

Copiar la carpeta `notifier\windows` a la computadora destino y ejecutar:

```powershell
powershell.exe -ExecutionPolicy Bypass -File .\install-client.ps1 -ServerUrl "http://192.168.1.151:3000" -IpAddress "IP_DE_LA_PC" -StartNow
```

Tambien se puede abrir `Instalar App Chat Notificador.bat` y completar los datos.

El log del notificador queda en:

```text
%LOCALAPPDATA%\AppChat\notifier.log
```

## Homero

```powershell
powershell.exe -ExecutionPolicy Bypass -File .\install-client.ps1 -ServerUrl "http://192.168.1.151:3000" -IpAddress "192.168.1.201" -StartNow
```
