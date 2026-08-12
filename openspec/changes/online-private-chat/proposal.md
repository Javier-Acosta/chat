## Why

La aplicación actual está pensada para una red local: identifica destinatarios por IP y equipos registrados. Esto impide que las personas conversen desde Internet y no ofrece una identidad ni control de acceso adecuados para un chat privado.

El primer lanzamiento debe permitir conversaciones directas, privadas y persistentes entre personas autorizadas por invitación, desde una aplicación desplegada públicamente.

## What Changes

- Sustituir el modelo de equipos/IP por cuentas de usuario identificables.
- Incorporar acceso únicamente por invitación, con activación de cuenta e inicio/cierre de sesión.
- Crear conversaciones privadas uno-a-uno y mensajes persistentes entre sus dos participantes.
- Sincronizar mensajes y presencia mediante un servicio remoto; la entrega no dependerá de que ambos usuarios estén en la misma red local.
- Retirar del flujo de usuario el directorio de computadoras, las IP, el notificador de Windows y el almacenamiento local de respaldo.
- **BREAKING**: Las APIs y los datos actuales centrados en `computerId` dejan de representar el dominio principal y se reemplazarán por usuarios y conversaciones.

## Capabilities

### New Capabilities

- `invitation-access`: acceso por invitación, activación de cuentas y sesiones autenticadas.
- `private-direct-messaging`: conversaciones privadas uno-a-uno, mensajería persistente y sincronización remota.

### Modified Capabilities

- Ninguna. No existen especificaciones principales vigentes para el MVP local completado.

## Impact

- Interfaz de chat, rutas API y modelos del dominio de `app/` y `lib/`.
- Esquema y reglas de acceso de PocketBase, que pasará a alojar identidades, invitaciones, conversaciones y mensajes.
- Configuración de despliegue y variables de entorno para ejecutar tanto la aplicación como PocketBase de forma pública y segura.
- Se eliminará la compatibilidad funcional con el directorio de equipos basado en IP y sus clientes locales.

## Scope Note

The first release remains focused on private direct messages. Group conversations and channels are optional follow-on capabilities; the data model will reserve a conversation type so they can be added without replacing persisted messages.
