// Add only the settings collection; do not re-import an existing database schema.
import nextEnv from "@next/env";
import PocketBase from "pocketbase";

nextEnv.loadEnvConfig(process.cwd());
const url = process.env.POCKETBASE_URL ?? process.env.NEXT_PUBLIC_POCKETBASE_URL;
if (!url || new URL(url).protocol !== "https:") throw new Error("Configurar POCKETBASE_URL con HTTPS.");
const pb = new PocketBase(url);
await pb.collection("_superusers").authWithPassword(process.env.POCKETBASE_ADMIN_EMAIL, process.env.POCKETBASE_ADMIN_PASSWORD);
try {
  await pb.collections.getOne("app_settings");
} catch (error) {
  if (error.status !== 404) throw error;
  await pb.collections.create({
    name: "app_settings", type: "base",
    listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { name: "settingKey", type: "text", required: true, max: 32 },
      { name: "displayName", type: "text", required: true, max: 80 },
      { name: "created", type: "autodate", onCreate: true, onUpdate: false },
      { name: "updated", type: "autodate", onCreate: false, onUpdate: true },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_app_settings_key ON app_settings (settingKey)"],
  });
  console.log("Colección privada de configuración creada.");
}
try {
  await pb.collection("app_settings").getFirstListItem("settingKey = 'primary'");
  console.log("Configuración existente preservada.");
} catch (error) {
  if (error.status !== 404) throw error;
  await pb.collection("app_settings").create({ settingKey: "primary", displayName: "Mesa de Entrada" });
  console.log("Configuración inicial creada. No se modificaron conversaciones ni cuentas.");
}
