# Route map

The MVP is login-free and local-network only.

- `/`: Main workspace with tabs for Mesa de Entrada, destination computer, and computer directory.
- `/api/snapshot`: Current computers, messages, and audit events.
- `/api/admin/session`: Admin session status, login, and logout for computer configuration.
- `/api/computers`: List and create destination computers.
- `/api/computers/[id]`: Read and update a registered computer.
- `/api/computers/[id]/audits`: Read audit history for one computer.
- `/api/identify`: Detect the caller private IP and match it to an active computer.
- `/api/heartbeat`: Mark a browser or Windows notifier session online.
- `/api/messages`: List and create messages.
- `/api/messages/[id]/read`: Mark a message as read after `Entendido`.
- `/api/notification-client/poll`: Poll endpoint for the lightweight Windows notifier.

Destination computers identify automatically by private IP. For local development, `127.0.0.1` is seeded as `Equipo local`.
