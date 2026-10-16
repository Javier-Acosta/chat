# Publicar App Chat en Dokploy

Dominios verificados: https://chat.catamarca.io y https://appchat-pocketbase-b2ffd0-187-77-225-53.sslip.io (PocketBase). La dirección HTTP de PocketBase redirige a HTTPS.

## Aplicación

1. En Dokploy, usar la aplicación del chat conectada al repositorio `Javier-Acosta/chat` y la rama que contenga estos cambios.
2. Seleccionar compilación **Dockerfile**, ruta `Dockerfile`, contexto `.`. El contenedor escucha en **3000**.
3. En Domains, configurar `chat.catamarca.io`, puerto de contenedor `3000`, HTTPS y certificado Let's Encrypt.
4. Copiar las variables de `.env.dokploy.example` al entorno de la aplicación, reemplazando las credenciales con las existentes de `.env.local`. Los valores son variables de ejecución, no argumentos de compilación.
5. Copiar las tres variables de `.env.push.local` al mismo entorno. Este archivo se genera una sola vez con `node scripts/generate-push-keys.mjs` y está ignorado por Git. Mantener las mismas claves en futuros despliegues.
6. Desplegar y revisar los logs. El Dockerfile excluye `.env*`, datos locales y credenciales de la imagen.

Para cargar todas las variables en un solo paso, ejecutar `node scripts/prepare-dokploy-env.mjs` y copiar el contenido del archivo generado `.env.dokploy.local` a **Environment** en Dokploy. Ese archivo contiene secretos: está excluido de Git y de Docker. Se generó durante esta implementación.

`POCKETBASE_URL` permite una conexión exclusivamente del servidor: no es necesario que el navegador contacte PocketBase. No se necesita otro despliegue de base de datos si se conserva la instancia proporcionada.

## Colección de notificaciones

La colección privada `push_subscriptions` se prepara con `node scripts/setup-web-push.mjs`, usando las credenciales de `.env.local` y `POCKETBASE_URL` de la instancia destino. El script sólo crea esta colección si falta. Se creó en la instancia indicada durante esta implementación.

No ejecutar el instalador general de esquemas sobre una instancia existente como paso automático de despliegue: revisar y respaldar primero. El volumen persistente de PocketBase debe conservar `pb_data`; mantener copias de seguridad.

## Persistencia, backups y restauración de PocketBase

1. En la aplicación de PocketBase de Dokploy, crear o confirmar un **volumen persistente** cuyo destino sea el directorio `pb_data` usado por el contenedor (por ejemplo, `/pb/pb_data` si la imagen ejecuta PocketBase desde `/pb`). No continuar hasta comprobar que el volumen contiene `data.db` y conserva el mismo contenido después de un redeploy.
2. Crear un bucket S3 separado del VPS para las copias. En PocketBase, abrir **Settings → Backups**, configurar ese destino S3 y conservar al menos 14 copias diarias. No guardar las únicas copias en el mismo volumen o servidor.
3. Después de desplegar la versión que incluye el runner de backup, probar un backup manual desde una consola o un **Application Job** de la aplicación de chat:

   ```bash
   node scripts/backup-pocketbase.mjs
   ```

   El comando usa la API de backups de PocketBase y confirma que se generó un ZIP. Revisar que el archivo aparezca también en el bucket S3 configurado.
4. En Dokploy, crear un **Application Job** diario a las 02:30 con el comando `node scripts/backup-pocketbase.mjs` y revisar su primer log exitoso. El job usa las variables de entorno ya configuradas en la aplicación de chat; si se ejecuta dentro de otro contenedor, configurar allí las tres credenciales de PocketBase.
5. Una vez al mes, validar la restauración **en una instancia aislada**: restaurar un ZIP de prueba, iniciar PocketBase, comprobar cuentas y mensajes, y luego destruir esa instancia de prueba. Nunca restaurar directamente la producción para comprobar un backup.

Para restaurar producción por un incidente real: detener primero la aplicación Next.js para evitar escrituras, usar el panel de PocketBase **Settings → Backups** para restaurar el archivo elegido y esperar el reinicio de PocketBase. Verificar espacio libre suficiente —al menos el doble del tamaño de `pb_data`— antes de iniciar la restauración. Después comprobar el inicio de sesión, una conversación y el log de la aplicación antes de reabrir el acceso.

Compatibilidad con la instancia heredada: `node scripts/migrate-online-compat.mjs` permite valores falsos en `active` y `admin`, cierra la creación/edición/borrado directos de cuentas desde PocketBase y vuelve opcionales los metadatos LAN heredados de mensajes. Las cuentas se gestionan a través de las rutas autorizadas del chat. No elimina campos ni registros.

## Uso y comprobación

Ingresar en https://chat.catamarca.io, pulsar **Activar notificaciones** y aceptar el permiso del navegador. No se instala un programa de Windows ni se almacena la contraseña en el equipo.

Probar con dos cuentas desde navegadores o perfiles diferentes: enviar desde Mesa a un empleado, cerrar la pestaña del empleado y comprobar el aviso. Hacer clic debe abrir el chat. Probar también la respuesta a Mesa, desactivación de avisos y cierre de sesión. Cerrar sesión elimina la suscripción de ese navegador antes de cerrar la cuenta.

El aviso no contiene el texto privado del mensaje. Las suscripciones caducadas (404/410) se eliminan automáticamente. Un error push no invalida un mensaje ya guardado. El envío se ejecuta después de la respuesta HTTP; no hay cola durable de reintentos ante caída del servidor.

Las alertas funcionan con la pestaña cerrada cuando el navegador y el sistema permiten recibir push. No se garantiza entrega con el navegador completamente detenido o el equipo apagado. En iPhone/iPad se requiere añadir la web a la pantalla de inicio antes de habilitarlas. Verificar que Windows y el navegador permitan notificaciones.

No se incorporó caché sin conexión de conversaciones ni credenciales.

## Lectura, respuesta rápida y configuración

Los mensajes propios muestran Enviado hasta que el otro participante visualiza el aviso en la conversación activa. Leído no se registra al recibir una notificación, abrir otra conversación o dejar el navegador minimizado. El botón Ya voy de empleados envía una respuesta persistente por el mismo canal y conserva cualquier borrador.

Para una instancia existente, `node scripts/setup-app-settings.mjs` crea únicamente la colección privada de configuración y su registro inicial si faltan; preserva los valores existentes. No ejecutar el instalador general para esta actualización. Mesa de Entrada puede cambiar el nombre mostrado desde Guardar nombre.

Vaciar chat elimina el historial para ambos participantes, sólo está disponible para Mesa de Entrada y requiere confirmación. No usarlo como paso de verificación en producción.

Verificación aislada: ejecutar `npm test`, compilar con `npx next build --webpack` y ejecutar `node scripts/test-chat-e2e.mjs`. Esta última prueba levanta Next.js y una base simulada exclusivamente en localhost (puertos 3100 y 8099); no consulta ni modifica datos de producción. Agregar `--preview` para inspección visual y detener con Ctrl+C.
