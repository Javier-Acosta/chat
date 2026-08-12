export const pocketBaseCollections = [
  {
    name: "computers",
    fields: ["ipAddress", "alias", "sector", "active", "created", "updated"],
  },
  {
    name: "computer_audit_events",
    fields: ["computerId", "action", "changedFields", "snapshot", "created"],
  },
  {
    name: "receiver_sessions",
    fields: ["computerId", "ipAddress", "kind", "lastSeen", "created"],
  },
  {
    name: "messages",
    fields: ["computerId", "senderSide", "text", "state", "created", "updated"],
  },
];

export const pocketBaseEnvKeys = [
  "NEXT_PUBLIC_POCKETBASE_URL",
  "POCKETBASE_ADMIN_EMAIL",
  "POCKETBASE_ADMIN_PASSWORD",
];
