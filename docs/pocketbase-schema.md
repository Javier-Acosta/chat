# PocketBase schema

PocketBase is the MVP database and real-time backend. Environment variables are read from `.env.local`; do not commit values.

Required environment variable names:

- `NEXT_PUBLIC_POCKETBASE_URL`
- `POCKETBASE_ADMIN_EMAIL`
- `POCKETBASE_ADMIN_PASSWORD`

`NEXT_PUBLIC_POCKETBASE_URL` can be used in browser code. Admin credentials must stay server-side only.

## Collections

Run the setup script after PocketBase is running:

```bash
npm run setup:pocketbase
```

The script authenticates with server-side admin credentials and imports the collections below.

### computers

- `ipAddress` text, required, unique
- `alias` text, required
- `sector` text
- `active` bool, required
- `created` date
- `updated` date

### computer_audit_events

- `computerId` relation to `computers`, required
- `action` select: `created`, `updated`, `activated`, `deactivated`
- `changedFields` json
- `snapshot` json
- `created` date

### receiver_sessions

- `computerId` relation to `computers`, required
- `ipAddress` text, required
- `kind` select: `browser`, `windows-notifier`
- `lastSeen` date
- `created` date

### messages

- `computerId` relation to `computers`, required
- `senderSide` select: `mesa`, `computer`
- `text` text, required
- `state` select: `sent`, `received`, `read`
- `created` date
- `updated` date

## Runtime behavior

The route handlers try PocketBase first. If PocketBase is unavailable during local development, they fall back to a local JSON store at `.data/store.json` with the same field names so conversations, computer configuration, and audit events survive server restarts. Set `APP_CHAT_STORE_FILE` to override that path.

In production/local rollout, keep PocketBase reachable when you need a shared database across machines. The JSON fallback is local to the server process host.
