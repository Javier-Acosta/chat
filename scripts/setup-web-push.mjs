import nextEnv from "@next/env";
import PocketBase from "pocketbase";

nextEnv.loadEnvConfig(process.cwd());
const url = process.env.POCKETBASE_URL ?? process.env.NEXT_PUBLIC_POCKETBASE_URL;
if (!url || !process.env.POCKETBASE_ADMIN_EMAIL || !process.env.POCKETBASE_ADMIN_PASSWORD) throw new Error("Falta la configuración de PocketBase.");
if (new URL(url).protocol !== "https:" && !["localhost", "127.0.0.1", "pocketbase"].includes(new URL(url).hostname)) {
  throw new Error("Usá HTTPS o la dirección interna de PocketBase antes de enviar credenciales.");
}
const pb = new PocketBase(url);
await pb.collection("_superusers").authWithPassword(process.env.POCKETBASE_ADMIN_EMAIL, process.env.POCKETBASE_ADMIN_PASSWORD);
try {
  await pb.collections.getOne("push_subscriptions");
  console.log("La colección push_subscriptions ya existe; no se modificó.");
} catch (error) {
  if (error.status !== 404) throw error;
  await pb.collections.create({
    name: "push_subscriptions", type: "base",
    listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { name: "userId", type: "text", required: true, max: 15 },
      { name: "endpointHash", type: "text", required: true, max: 64 },
      { name: "subscription", type: "json", required: true },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_push_endpoint ON push_subscriptions (endpointHash)", "CREATE INDEX idx_push_user ON push_subscriptions (userId)"],
  });
  console.log("Colección privada push_subscriptions creada. Las colecciones existentes no se modificaron.");
}
