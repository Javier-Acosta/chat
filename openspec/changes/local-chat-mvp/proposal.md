## Why

Mesa de Entrada necesita enviar avisos operativos a computadoras internas sin depender de internet ni de mensajeria externa. Una app web central en la red local permite identificar equipos por IP privada, enviar mensajes de forma simple y dejar trazabilidad basica.

## What Changes

- Add a local web chat MVP served from a central application on the private network.
- Add a computer directory where operators can register destination computers by private IP, alias, sector, and active status.
- Add a Mesa de Entrada conversation view for choosing a destination computer and sending short messages.
- Add a destination computer conversation view that receives messages and can reply while the browser session is open.
- Add a lightweight Windows notification app so destination computers can show alerts even when the browser is not open.
- Add message history with delivery/read state where `read` requires an explicit `Entendido` acknowledgement.
- Add audit history for computer registration and configuration changes.
- Keep the MVP login-free for the first local deployment.
- Add online/offline presence based on active browser sessions, without requiring internet access.

## Capabilities

### New Capabilities

- `computer-directory`: Register and manage destination computers identified by private IP and human-friendly labels.
- `local-messaging`: Send, receive, display, and store local network messages between Mesa de Entrada and destination computers.
- `presence-and-delivery`: Track whether registered computers are online and whether messages were sent, received, or read.
- `out-of-browser-notifications`: Notify destination computers of new messages even when the web app is not open, using a lightweight Windows app on the destination computer.

### Modified Capabilities

None.

## Impact

- Affects the Next.js app UI, server-side data access, and real-time update mechanism.
- Requires persistent storage for computers, sessions, messages, and delivery state.
- Requires persistent audit records for computer registration/configuration changes.
- Requires a local notification strategy for computers that must alert users without an open browser.
- Uses PocketBase as the database and real-time backend for the MVP.
- May require local-network configuration so destination computers can open the central app URL.
