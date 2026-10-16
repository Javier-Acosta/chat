# Despliegue del chat online

Para el despliegue actual en `chat.catamarca.io` con notificaciones web, seguir [la guía de Dokploy](./dokploy.md). El notificador Windows es una alternativa heredada y ya no es necesario para ese flujo.

## Componentes

El servicio requiere dos despliegues con HTTPS:

1. **Next.js**: la interfaz y las rutas autenticadas del servidor.
2. **PocketBase**: autenticación, invitaciones y mensajes, en una instancia con volumen persistente para `pb_data`.

No despliegues PocketBase en una plataforma sin disco persistente. Los mensajes y las cuentas se almacenan en su base SQLite.

## Variables de entorno

Configura estas variables en el despliegue de Next.js y en el entorno usado por los scripts:

| Variable | Alcance | Uso |
| --- | --- | --- |
| `NEXT_PUBLIC_POCKETBASE_URL` | navegador y servidor | URL HTTPS pública de PocketBase. |
| `NEXT_PUBLIC_APP_URL` | navegador y servidor | URL HTTPS pública del chat; genera enlaces de invitación. |
| `POCKETBASE_ADMIN_EMAIL` | sólo servidor | Superusuario de PocketBase para rutas administrativas y scripts. |
| `POCKETBASE_ADMIN_PASSWORD` | sólo servidor | Contraseña del superusuario. |
| `CHAT_BOOTSTRAP_EMAIL` | sólo script | Correo de la primera cuenta administradora del chat. |
| `CHAT_BOOTSTRAP_PASSWORD` | sólo script | Contraseña de la primera cuenta administradora. |
| `CHAT_BOOTSTRAP_NAME` | sólo script | Nombre mostrado de la cuenta administradora. |

Nunca expongas ni prefijes con `NEXT_PUBLIC_` las credenciales administrativas o de bootstrap.

## Puesta en marcha

1. Configura DNS y HTTPS para ambas URLs.
2. Inicia PocketBase con un volumen persistente y habilita copias de `pb_data`; para el procedimiento exacto de Dokploy, consulta [la guía operativa](./dokploy.md#persistencia-backups-y-restauración-de-pocketbase).
3. Configura las variables de entorno en Next.js.
4. Ejecuta `npm.cmd run setup:pocketbase` una vez por cambio de esquema.
5. Ejecuta `npm.cmd run bootstrap:chat-admin` para crear o actualizar el administrador.
6. Publica la aplicación: `npm.cmd run build` y `npm.cmd run start`.
7. Inicia sesión como administrador, genera una invitación desde la barra lateral y prueba la activación en una ventana privada.

## Copias de seguridad y reversión

- Haz una copia consistente de `pb_data` antes de actualizar PocketBase o importar colecciones.
- Verifica la restauración periódicamente en una instancia aislada.
- Para revertir la aplicación, despliega la versión anterior de Next.js. No ejecutes importaciones destructivas de colecciones como parte de una reversión.
- Las colecciones heredadas se conservan fuera del flujo de la aplicación; elimínalas manualmente sólo después de contar con una copia verificada y de aceptar la pérdida definitiva de esos datos.

## Verificación operativa

- La página de chat usa HTTPS y muestra `Conectado en tiempo real` al abrir una conversación.
- Una invitación usada, vencida o revocada no permite crear cuenta.
- Un usuario desactivado no puede iniciar sesión ni acceder con una sesión anterior.
- Dos usuarios desde navegadores distintos reciben los mensajes de la conversación abierta sin recargar la página.
