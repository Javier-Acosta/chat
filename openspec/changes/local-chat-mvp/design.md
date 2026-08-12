## Context

The project is a Next.js app scaffold with PocketBase already listed as a dependency. PocketBase is the chosen database and real-time backend for the MVP. The target product is a local-network chat tool for Mesa de Entrada to contact internal computers identified by private IP. The preferred architecture is a central web app on the LAN: Mesa de Entrada and destination computers open the same local URL in a browser, and the server coordinates registration, presence, messages, and history.

The MVP includes a central web app and a lightweight Windows notification app for destination computers that must alert users even when the browser is not open. Destination computers identify themselves automatically by private IP. Conversation views remain login-free, while the computer administration section requires an administrator login. Direct peer-to-peer delivery is intentionally deferred.

## Goals / Non-Goals

**Goals:**

- Provide a central web app for Mesa de Entrada and registered computers to exchange messages on the private network.
- Identify destination computers by private IP plus an operator-friendly alias and sector.
- Automatically match each destination computer to its registered record by private IP when it opens the computer view or starts the Windows notification app.
- Configure destination names such as `Caja 1`, `Oficina`, or `Consultorio 2` alongside private IPs.
- Require administrator login before configuring destination computers.
- Show online/offline state based on active browser sessions.
- Store message history and delivery/read state.
- Store audit history for computer registration and configuration changes.
- Show a local notification on destination computers even when the browser is not open.
- Require an explicit `Entendido` acknowledgement before a received message becomes read.
- Keep the app usable on a local network without internet access.

**Non-Goals:**

- No direct IP socket delivery from Mesa de Entrada to each computer in the MVP.
- No internet push notifications.
- No multi-branch, remote-access, or public WAN deployment.
- No login for Mesa de Entrada conversation or destination computer conversation views.
- No complex user-permission model beyond an administrator gate for computer configuration unless added later.

## Decisions

### Use a central web app on the LAN

All participants connect to the central Next.js application. Mesa de Entrada uses an operator conversation view, while each destination computer uses a computer conversation view.

Alternatives considered:

- Direct send by IP: rejected for MVP because every destination computer would need a listener service, firewall rules, and installation/maintenance.
- Third-party chat service: rejected because the app must work locally and avoid external dependencies.

### Add a lightweight Windows notification app

A browser-only app cannot reliably notify a computer when the browser is closed. To meet this requirement, each destination computer that needs out-of-browser alerts will run a lightweight Windows app that starts automatically, connects to the central app, identifies the computer by private IP, watches for messages for its registered computer, and triggers an OS-level notification.

Alternatives considered:

- Browser notifications only: rejected because they require an open browser/service worker constraints and are not reliable enough for the stated requirement.
- Full desktop chat client: deferred because the central web app should remain the primary product experience.
- Direct IP delivery: rejected for messaging transport, but the local component may use the configured computer/IP identity to subscribe to its own messages.

### Use PocketBase for MVP persistence and real-time updates

PocketBase SHALL store computers, computer audit events, messages, receiver sessions, and notification clients. PocketBase real-time subscriptions SHALL power browser updates and can also support the local notification component. This matches the existing dependency and keeps the MVP small.

The app reads PocketBase connection settings from environment variables. `NEXT_PUBLIC_POCKETBASE_URL` may be available to browser code. Admin credentials such as `POCKETBASE_ADMIN_EMAIL` and `POCKETBASE_ADMIN_PASSWORD` MUST remain server-side only and MUST NOT be exposed to client bundles, UI, logs, or generated artifacts.

Alternatives considered:

- SQLite directly from Next.js: simpler persistence, but real-time browser delivery would need custom polling or WebSocket infrastructure.
- Postgres: more operational overhead than needed for a single local deployment.

### Treat private IP as an identifier, not a delivery transport

The private IP helps Mesa de Entrada and admins identify the physical/logical destination computer. The computer view and Windows notification app use the current private IP to automatically find the matching registered computer. Actual message delivery is coordinated through the central app and PocketBase subscriptions rather than direct peer-to-peer sockets.

Alternatives considered:

- Use IP as the only identity: rejected because DHCP changes and shared devices make labels important.
- Require manual computer selection every time: rejected because the destination computer should start and identify itself automatically by IP.
- Require fixed IPs only: useful operationally, but too strict for the first specification; IPs remain editable when DHCP changes occur.

### Keep an audit trail for computer configuration

Computer registration and configuration changes are stored as audit events. Each audit event records the affected computer, action, timestamp, and changed fields so Mesa de Entrada can review how a destination was configured over time.

Alternatives considered:

- Only keep the current computer record: rejected because operational troubleshooting needs to know when IPs/names changed.
- Full user attribution: deferred because the MVP has no login.

### Model message state explicitly

Messages move through states such as `sent`, `received`, and `read`. The app marks messages received when delivered to an active session. It marks messages read only when the recipient clicks `Entendido`.

Alternatives considered:

- Store only message text: too little operational feedback for Mesa de Entrada.
- Mark as read automatically on display: rejected because Mesa de Entrada needs explicit confirmation that the destination user understood the message.

### Keep conversations login-free and protect computer administration

The first deployment does not require user accounts for Mesa de Entrada or destination computer conversations. The `Computadoras` section requires administrator login before creating, editing, activating, or deactivating computer records. Destination identity comes from automatic private-IP association.

Alternatives considered:

- Add operator login immediately: deferred to avoid slowing down the first LAN-only conversation workflow.
- Add per-computer credentials: deferred because the operational need is local messaging, not access control.

### Support bidirectional messages

Each conversation is between Mesa de Entrada and one registered computer. Mesa de Entrada can initiate messages, and the destination computer can reply from its open browser session.

Alternatives considered:

- Mesa de Entrada only: rejected because destination users need to answer operational messages without switching tools.

## Risks / Trade-offs

- Browser tab closed means web delivery is unavailable -> use the lightweight Windows notification app where out-of-browser alerts are required and keep messages in history.
- Windows notification app adds installation/maintenance work -> keep it lightweight, start it automatically with Windows, and document setup per destination computer.
- DHCP can change private IPs -> allow aliases/sectors and make IP editable.
- Multiple browser tabs may identify as the same computer -> treat the computer as online if at least one active session exists.
- PocketBase availability becomes critical -> document local startup and backup expectations during implementation.
- PocketBase admin credentials are sensitive -> use them only in server-side setup/migration code and never expose values in client code or logs.
- Local network/firewall configuration can block access -> keep deployment assumptions explicit and test from another LAN device before rollout.
- Login-free conversation access means anyone on the LAN with the URL could open Mesa or destination views -> keep deployment local-only and protect configuration with administrator login.

## Migration Plan

1. Define PocketBase collections for computers, computer audit events, receiver sessions, messages, and notification clients.
2. Build the operator and computer conversation views behind local routes.
3. Seed a few computers manually during development.
4. Build and document the lightweight Windows notification app for destination computers.
5. Test delivery between two browser sessions on the same machine, then across two LAN devices.
6. Test out-of-browser notification on at least one destination computer.
7. Roll back by disabling the new routes/Windows notification app and preserving stored records for later inspection.

## Open Questions

- Are IPs expected to be static/reserved by DHCP, or can they change often?
