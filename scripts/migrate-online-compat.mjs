import nextEnv from "@next/env";
import PocketBase from "pocketbase";

nextEnv.loadEnvConfig(process.cwd());
const url = process.env.POCKETBASE_URL ?? process.env.NEXT_PUBLIC_POCKETBASE_URL;
if (!url || new URL(url).protocol !== "https:") throw new Error("Configurar POCKETBASE_URL con HTTPS.");
const pb = new PocketBase(url);
await pb.collection("_superusers").authWithPassword(process.env.POCKETBASE_ADMIN_EMAIL, process.env.POCKETBASE_ADMIN_PASSWORD);

const users = await pb.collections.getOne("users");
await pb.collections.update(users.id, {
  // Accounts and privilege changes are managed exclusively by authenticated
  // Next.js operations with superuser credentials, never public PocketBase APIs.
  createRule: null, updateRule: null, deleteRule: null,
  fields: users.fields.map((field) => ["active", "admin"].includes(field.name) ? { ...field, required: false } : field),
});
console.log("Cuentas: registro público cerrado y campos booleanos compatibles.");

const messages = await pb.collections.getOne("messages");
await pb.collections.update(messages.id, {
  // Keep legacy values and fields, but no longer require LAN metadata for new messages.
  fields: messages.fields.map((field) => ["computerId", "senderSide", "state"].includes(field.name) ? { ...field, required: false } : field),
});
console.log("Mensajes: metadatos LAN opcionales. Ningún registro fue eliminado.");
