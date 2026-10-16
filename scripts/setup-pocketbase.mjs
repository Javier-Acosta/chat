import nextEnv from "@next/env";
import PocketBase from "pocketbase";

const { loadEnvConfig } = nextEnv;
loadEnvConfig(process.cwd());

const url = process.env.NEXT_PUBLIC_POCKETBASE_URL;
const email = process.env.POCKETBASE_ADMIN_EMAIL;
const password = process.env.POCKETBASE_ADMIN_PASSWORD;

if (!url || !email || !password) {
  throw new Error("Missing NEXT_PUBLIC_POCKETBASE_URL, POCKETBASE_ADMIN_EMAIL or POCKETBASE_ADMIN_PASSWORD.");
}

const pb = new PocketBase(url);
pb.autoCancellation(false);

const base = (name, fields, indexes = []) => ({
  name, type: "base", system: false,
  listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
  fields, indexes,
});
const field = (name, type, required = false) => ({ name, type, system: false, hidden: false, presentable: false, required });
const text = (name, required = false, max = 0) => ({ ...field(name, "text", required), min: 0, max, pattern: "" });
const bool = (name, required = false) => field(name, "bool", required);
const date = (name, required = false) => ({ ...field(name, "date", required), min: "", max: "" });
const select = (name, values, required = false) => ({ ...field(name, "select", required), maxSelect: 1, values });
const autoDate = (name, onCreate, onUpdate) => ({ name, type: "autodate", system: false, hidden: false, presentable: false, required: false, onCreate, onUpdate });
const timestamps = () => [autoDate("created", true, false), autoDate("updated", false, true)];

const collections = [
  {
    name: "users", type: "auth", system: false,
    listRule: "id = @request.auth.id", viewRule: "id = @request.auth.id", createRule: null, updateRule: null, deleteRule: null,
    passwordAuth: { enabled: true, identityFields: ["email"] },
    fields: [text("name", true, 120), bool("active"), bool("admin")],
    indexes: ["CREATE INDEX idx_users_active ON users (active)"],
  },
  base("invitations", [text("email", true, 254), text("tokenHash", true, 64), date("expiresAt", true), select("status", ["pending", "revoked", "used"], true), date("usedAt"), ...timestamps()], ["CREATE UNIQUE INDEX idx_invitations_token ON invitations (tokenHash)", "CREATE INDEX idx_invitations_email ON invitations (email)"]),
  base("conversations", [select("type", ["direct"], true), text("pairKey", true, 64), date("lastMessageAt"), ...timestamps()], ["CREATE UNIQUE INDEX idx_conversations_pair ON conversations (pairKey)"]),
  base("conversation_members", [text("conversationId", true, 15), text("userId", true, 15), date("lastReadAt"), ...timestamps()], ["CREATE UNIQUE INDEX idx_membership_pair ON conversation_members (conversationId, userId)", "CREATE INDEX idx_membership_user ON conversation_members (userId)"]),
  base("messages", [text("conversationId", true, 15), text("senderId", true, 15), text("text", true, 4000), ...timestamps()], ["CREATE INDEX idx_messages_conversation_created ON messages (conversationId, created)"]),
  base("app_settings", [text("settingKey", true, 32), text("displayName", true, 80), ...timestamps()], ["CREATE UNIQUE INDEX idx_app_settings_key ON app_settings (settingKey)"]),
];

await pb.collection("_superusers").authWithPassword(email, password);
await pb.collections.import(collections, false);
try {
  await pb.collection("app_settings").getFirstListItem("settingKey = 'primary'");
} catch {
  await pb.collection("app_settings").create({ settingKey: "primary", displayName: "Mesa de Entrada" });
}
console.log("PocketBase online-chat schema installed. Legacy application collections were preserved for manual backup/removal.");
