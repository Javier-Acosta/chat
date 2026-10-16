# Notificador de Windows — Mesa de Entrada

El notificador muestra alertas de Windows aunque el navegador esté cerrado. Está asociado a la cuenta del empleado, no a una dirección IP, y sólo recibe los mensajes destinados a esa cuenta.

## Instalar en la computadora de un empleado

Copiá esta carpeta a la PC del empleado y, en su sesión de Windows, ejecutá:

\`\`\`powershell
powershell.exe -ExecutionPolicy Bypass -File .\install-client.ps1 -ServerUrl "http://192.168.1.187:3000" -Email "empleado@ejemplo.gob.ar" -StartNow
\`\`\`

El instalador solicita la contraseña de App Chat de forma oculta y la guarda protegida por Windows para ese usuario. No se escribe la contraseña en el acceso directo ni en los argumentos de inicio.

Después de instalarse, el notificador:

- inicia con la sesión de Windows;
- consulta nuevos mensajes cada 15 segundos;
- abre App Chat al hacer clic en la notificación;
- registra diagnósticos en \`%LOCALAPPDATA%\AppChat\notifier.log\`.

Para una instalación manual sin iniciarlo inmediatamente, quitá \`-StartNow\`. La primera ejecución no muestra mensajes anteriores; a partir de entonces conserva el último mensaje notificado para recuperar los recibidos mientras el equipo estuvo apagado.
