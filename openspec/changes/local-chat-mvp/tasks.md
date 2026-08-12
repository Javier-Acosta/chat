## 1. Project And Framework Readiness

- [x] 1.1 Read the relevant Next.js 16 docs under `node_modules/next/dist/docs/` before changing app routes, server actions, or real-time integration code.
- [x] 1.2 Confirm the local PocketBase startup/configuration path and document required environment variable names without exposing values.
- [x] 1.3 Define the initial route map for Mesa de Entrada, computer conversation, and computer administration views without login.
- [x] 1.4 Define the lightweight Windows notification app startup approach so it can run automatically when Windows starts.

## 2. Data Model

- [x] 2.1 Create PocketBase collections or migration notes for registered computers with private IP, alias, sector, active status, and timestamps.
- [x] 2.2 Create storage for computer audit events with affected computer, action, timestamp, and changed fields.
- [x] 2.3 Create storage for receiver sessions and notification clients associated with registered computers and last-seen timestamps.
- [x] 2.4 Create storage for bidirectional messages with sender side, destination computer, text, timestamps, and state values `sent`, `received`, and `read`.
- [x] 2.5 Add validation helpers for required computer fields, private IP format, non-empty message text, and allowed message states.
- [x] 2.6 Ensure `POCKETBASE_ADMIN_EMAIL` and `POCKETBASE_ADMIN_PASSWORD` are used only in server-side setup/migration paths and never sent to the browser.

## 3. Computer Directory

- [x] 3.1 Build a computer list view showing alias, private IP, sector, active status, and online/offline presence.
- [x] 3.2 Build admin-login-protected create/edit flows for registered computers.
- [x] 3.3 Hide inactive computers from normal send selection while preserving their history.
- [x] 3.4 Record audit events when computers are created, renamed, assigned a new IP, moved to another sector, activated, or deactivated.
- [x] 3.5 Build a computer audit history view.

## 4. Local Messaging

- [x] 4.1 Build the Mesa de Entrada conversation view with destination selection, message compose, send action, reply display, and recent history.
- [x] 4.2 Build the destination computer conversation view that auto-associates the browser session with a registered computer by private IP.
- [x] 4.3 Deliver new messages and replies without page refresh while the browser session is active.
- [x] 4.4 Add an `Entendido` action so recipients explicitly mark messages as read.
- [x] 4.5 Allow destination computers to send replies back to Mesa de Entrada in the same conversation.

## 5. Presence And Delivery

- [x] 5.1 Mark receiver sessions online when the receiver view connects or refreshes activity.
- [x] 5.2 Mark computers offline when no receiver session remains active within the configured timeout.
- [x] 5.3 Update message state to `received` when delivered to an active receiver session.
- [x] 5.4 Update message state to `read` only when the recipient clicks `Entendido`.

## 6. Out-Of-Browser Notifications

- [x] 6.1 Build a lightweight Windows notification app that can run on a destination computer without an open browser.
- [x] 6.2 Configure the Windows notification app to start automatically with Windows.
- [x] 6.3 Auto-associate the Windows notification app with one registered computer by private IP.
- [x] 6.4 Notify the destination computer when a new message arrives while the browser is closed.
- [x] 6.5 Show an unconfigured state when the Windows notification app starts from an unregistered IP.
- [x] 6.6 Open the computer conversation view when the user activates the notification.
- [x] 6.7 Show unavailable live-notification state when both browser session and Windows notification app are offline.

## 7. Verification

- [x] 7.1 Test bidirectional message sending between two browser sessions on the development machine.
- [x] 7.2 Test receiver presence transitions for connect, idle timeout, and reconnect.
- [x] 7.3 Test registered computer validation, editing, deactivation, and history/audit preservation.
- [x] 7.4 Test out-of-browser notification with the browser closed on a destination computer running the Windows notification app.
- [x] 7.5 Test access from another computer on the same private network using the central app URL.
- [x] 7.6 Run lint/build checks available in the project and record any unresolved limitations.
