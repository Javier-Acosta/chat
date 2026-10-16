## 1. Preparación del servicio remoto

- [x] 1.1 Definir las variables de entorno separadas para la aplicación pública, PocketBase público y credenciales de administración exclusivas del servidor.
- [ ] 1.2 Preparar el despliegue HTTPS de Next.js y PocketBase con almacenamiento persistente y copias de seguridad.
- [x] 1.3 Eliminar del modo online el fallback a `.data/store.json` y mostrar fallos de conexión recuperables.

## 2. Identidad e invitaciones

- [x] 2.1 Crear las colecciones de cuentas, invitaciones y roles administrativos en PocketBase con sus índices y reglas de acceso.
- [x] 2.2 Implementar el bootstrap seguro de la primera cuenta administradora fuera de la interfaz pública.
- [x] 2.3 Implementar rutas protegidas para crear, listar y revocar invitaciones de un solo uso con vencimiento.
- [x] 2.4 Implementar el flujo de redención de invitación, creación de contraseña, inicio de sesión y cierre de sesión.
- [x] 2.5 Crear las pantallas de acceso, activación por invitación y administración de invitaciones.
- [ ] 2.6 Probar que una invitación vencida, revocada, usada o con correo distinto no crea una cuenta.
- [x] 2.7 Implementar la desactivación administrativa de cuentas, incluyendo la revocación de sesiones y el rechazo de toda operación privada de una cuenta desactivada.

## 3. Dominio y autorización de mensajes directos

- [x] 3.1 Crear las colecciones `conversations`, `conversation_members`, `messages` y estado de lectura con índices y reglas de pertenencia.
- [x] 3.1a Reservar un tipo de conversación extensible, aunque el lanzamiento inicial sólo admita conversaciones directas.
- [x] 3.2 Implementar la clave canónica única para garantizar una sola conversación por pareja de usuarios.
- [x] 3.3 Reemplazar los modelos y rutas centrados en equipos/IP por rutas autenticadas de usuarios, conversaciones y mensajes.
- [ ] 3.4 Implementar la consulta paginada del historial, el envío validado y la actualización de última lectura.
- [x] 3.5 Verificar en el servidor y en PocketBase que un no participante no puede leer, enviar, suscribirse ni marcar mensajes de otra conversación.
- [x] 3.6 Retirar las rutas y componentes del directorio de computadoras, notificador de Windows, presencia por IP y `computerId` del flujo de usuario.

## 4. Interfaz y sincronización online

- [x] 4.1 Reemplazar la interfaz de Mesa de Entrada por una lista de conversaciones directas y una vista de chat del usuario autenticado.
- [x] 4.2 Implementar el selector de usuario activo para iniciar o abrir conversaciones directas sin duplicados.
- [x] 4.3 Suscribir la conversación abierta a eventos remotos autorizados y actualizar la vista al recibir mensajes.
- [x] 4.4 Implementar la recuperación desde el último cursor, deduplicación y estado visual de reconexión tras una interrupción de Realtime.
- [x] 4.5 Mostrar confirmación de envío y recibos de lectura por participante, sin exponer datos de no miembros.
- [x] 4.6 Conservar el texto sin enviar en el compositor cuando falle temporalmente el envío.

## 5. Verificación y puesta en producción

- [ ] 5.1 Añadir pruebas de autorización cruzada, activación por invitación, conversación única, persistencia y reconciliación de reconexión.
- [x] 5.2 Ejecutar lint, pruebas y build de producción; corregir los fallos encontrados.
- [ ] 5.3 Probar de extremo a extremo con dos usuarios invitados desde redes o navegadores distintos.
- [x] 5.4 Documentar el despliegue, el bootstrap administrativo, las copias de seguridad y el procedimiento de reversión.

## 6. Corrección de avisos consecutivos

- [x] 6.1 Solicitar una nueva alerta al reemplazar la notificación de una conversación, activar el worker actualizado sin esperar el cierre de todas las pestañas y cubrir tres mensajes consecutivos con pruebas.
- [x] 6.2 Publicar la corrección en Dokploy y comprobar el worker servido en producción.

## 7. Lectura y respuesta de recepción

- [x] 7.1 Mostrar Enviado/Leído usando la lectura del otro participante y registrar sólo el último aviso visible con el chat en primer plano.
- [x] 7.2 Añadir el botón de empleado Ya voy como mensaje persistente, sin borrar borradores ni duplicar envíos simultáneos.
- [x] 7.3 Probar autorización, límites de lectura, actualización de recibos, respuesta rápida e interfaz; publicar en Dokploy.

## 8. Vaciado de historial de conversación

- [x] 8.1 Añadir un botón de Mesa de Entrada para vaciar el chat con confirmación explícita, autorización de servidor, limpieza de mensajes y restablecimiento de recibos.
