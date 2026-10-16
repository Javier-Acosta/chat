## Context

El MVP terminado modela una conversación entre una mesa y computadoras de una LAN. La identidad proviene de una IP, la presencia se renueva por *polling* y, si PocketBase no está disponible, existe un almacén JSON local. Ese modelo no puede ofrecer acceso remoto ni privacidad entre personas.

El nuevo MVP tendrá usuarios finales remotos, conversaciones directas y acceso restringido por invitación. PocketBase ya forma parte del proyecto y será el servicio remoto canónico para autenticación, datos y eventos de actualización; Next.js conservará la interfaz web y las operaciones de dominio que requieren privilegios.

## Goals / Non-Goals

**Goals:**

- Ofrecer una aplicación web pública y segura para usuarios invitados.
- Mantener una identidad autenticada independiente de la red, navegador o IP.
- Permitir una única conversación privada por cada par de usuarios y conservar sus mensajes.
- Actualizar la conversación abierta cuando existan mensajes nuevos, incluso entre redes distintas.
- Hacer que las reglas de datos impidan el acceso a invitaciones, conversaciones y mensajes ajenos.

**Non-Goals:**

- Grupos, canales, archivos adjuntos, llamadas, reacciones o edición/borrado de mensajes.
- Registro abierto, enlaces de invitación públicos o invitaciones emitidas por usuarios comunes.
- Migrar el historial local basado en computadoras; corresponde a otro producto y no contiene identidades de usuario válidas.
- Garantizar entrega de notificaciones push en este lanzamiento.

## Decisions

### Cuentas administradas por PocketBase y acceso por invitación

Se usará una colección de autenticación de PocketBase para las cuentas. Una colección privada de invitaciones contendrá correo normalizado, token de un solo uso, emisor, vencimiento, estado y fecha de aceptación. Un administrador autenticado crea, revoca y consulta invitaciones desde rutas protegidas de Next.js; el enlace de invitación permite crear la contraseña y activar la cuenta únicamente si el token es válido y coincide con el correo.

Esto evita una lista de permitidos difícil de auditar y permite verificar y revocar el acceso antes de que exista una sesión. El registro abierto se descarta porque contradice el requisito de acceso por invitación. Usar una contraseña compartida se descarta porque no identifica ni revoca a personas individualmente.

### Modelo explícito de conversación y participantes

El dominio remoto tendrá `conversations`, `conversation_members` y `messages`. Cada conversación directa tendrá exactamente dos miembros y una clave de pareja canónica, única, para impedir que se creen hilos duplicados. Cada mensaje guarda conversación, remitente, cuerpo y fecha de creación; el estado de lectura se modelará por miembro y conversación, no como un campo único por mensaje.

El modelo reemplaza `computers`, `receiver_sessions` y `computerId` para el flujo de usuario. Una relación directa usuario-a-mensaje no basta porque no representa de forma verificable quién puede leer el historial ni permite extender las confirmaciones más adelante.

### Autorización en dos capas

Las rutas de Next.js comprobarán la sesión y verificarán que el usuario sea miembro antes de crear, listar o marcar mensajes. Las reglas de acceso de PocketBase repetirán esa condición para sus colecciones, de modo que un cliente no pueda obtener datos de terceros aunque eluda la interfaz. Credenciales de superusuario sólo vivirán del lado servidor y nunca se enviarán al navegador.

Confiar sólo en la interfaz se descarta por inseguro. Exponer PocketBase sin reglas se descarta porque haría visible el historial privado a cualquier cliente autenticado.

### Sincronización remota con suscripción y recuperación

La interfaz cargará el historial paginado mediante API autenticada y se suscribirá a cambios autorizados de la conversación mediante PocketBase Realtime. Al recuperar foco, reconectar o recibir un evento de suscripción, volverá a consultar desde el último cursor para evitar mensajes perdidos o duplicados. La presencia se limita a un indicador de última actividad mientras la sesión está abierta; no se infiere de la IP.

Las consultas periódicas como único mecanismo se descartan porque aumentan la latencia y la carga. La suscripción sin recuperación se descarta porque una desconexión temporal podría dejar la vista desactualizada.

### Operación online sin respaldo local

PocketBase se desplegará con almacenamiento persistente, HTTPS y una URL pública configurada. Next.js se desplegará con variables de entorno separadas para la URL pública, la administración del backend y la URL de la aplicación. Si el backend no está disponible, el servicio devolverá un error explícito y no escribirá en `.data/store.json`.

El respaldo local actual se elimina del flujo online: podría dividir los datos por instancia y ocultar una falla de infraestructura. La aplicación deberá mostrar un estado recuperable de conexión y conservar el texto en el compositor del navegador hasta que el envío se confirme.

### Account deactivation and future conversation types

An administrator can deactivate a non-administrator account. Deactivation revokes active sessions and every private operation checks that the account remains active. The launch supports direct conversations only. The conversation schema reserves a type field, allowing groups or channels to be added later without migrating existing messages.

### Read receipts and arrival reply

Outgoing receipts use the other member's existing `lastReadAt`, never the sender's own cursor. The focused, visible conversation advances its cursor only to an incoming message visible in its scroll area. The server validates membership and the referenced message's conversation and sender, and stores that message's creation timestamp rather than the current time so concurrent arrivals remain unread. Membership events and periodic reconciliation refresh receipts. No schema migration is needed. Employees can send `Ya voy.` through the normal authenticated message route, with the existing Web Push delivery and persistence; the quick reply does not overwrite a draft.

## Risks / Trade-offs

- [Token de invitación filtrado] → Usar tokens de alta entropía almacenados como hash, vencimiento, un solo uso y revocación.
- [Reglas de PocketBase insuficientes o incorrectas] → Cubrir autorización con pruebas de acceso cruzado y mantener verificación de pertenencia también en Next.js.
- [Desconexión de Realtime] → Recuperar mensajes desde el último cursor al reconectar y deduplicar por identificador.
- [Pérdida de datos durante despliegue] → Usar volumen persistente, copias de seguridad verificadas y una migración explícita del esquema.
- [Cuenta administradora inicial no disponible] → Definir un procedimiento de bootstrap sólo por variable/CLI de despliegue, fuera de la interfaz pública.
- [Desactivación con sesión existente] → Revocar sesiones al desactivar y verificar el estado activo en cada operación privada.

## Migration Plan

1. Respaldar la instancia existente de PocketBase y el archivo local antes de cambiar esquemas.
2. Desplegar las nuevas colecciones, reglas e índice único de conversaciones sin redirigir tráfico.
3. Configurar el administrador inicial y emitir las primeras invitaciones.
4. Desplegar la aplicación online con las nuevas rutas e interfaz, verificando cuentas y mensajería con dos usuarios de prueba.
5. Retirar de la interfaz y rutas públicas el directorio de computadoras, notificador e IP; deshabilitar el fallback local.
6. Si hay una falla antes del paso 5, volver a la versión anterior y restaurar la configuración/esquema desde el respaldo. No se migrarán mensajes locales al nuevo dominio.

## Open Questions

- ¿La invitación se enviará por correo desde el sistema o el administrador copiará el enlace durante el primer lanzamiento?
- Resuelto: el administrador puede desactivar cuentas existentes; la desactivación revoca las sesiones activas.
- ¿Los usuarios podrán iniciar conversación con cualquier cuenta activa o se requerirá una lista de contactos aprobados?
