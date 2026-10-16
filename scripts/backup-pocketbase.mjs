import nextEnv from "@next/env";
import PocketBase from "pocketbase";

const { loadEnvConfig } = nextEnv;
loadEnvConfig(process.cwd());

const url = process.env.POCKETBASE_URL ?? process.env.NEXT_PUBLIC_POCKETBASE_URL;
const email = process.env.POCKETBASE_ADMIN_EMAIL;
const password = process.env.POCKETBASE_ADMIN_PASSWORD;

if (!url || !email || !password) {
  throw new Error("Falta POCKETBASE_URL (o NEXT_PUBLIC_POCKETBASE_URL), POCKETBASE_ADMIN_EMAIL o POCKETBASE_ADMIN_PASSWORD.");
}

const target = new URL(url);
if (target.protocol !== "https:" && !["localhost", "127.0.0.1", "pocketbase"].includes(target.hostname)) {
  throw new Error("Usá HTTPS para crear un backup remoto de PocketBase.");
}

const backupName = `app_chat_${new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "")}.zip`;
const pb = new PocketBase(url);
pb.autoCancellation(false);
await pb.collection("_superusers").authWithPassword(email, password);
await pb.backups.create(backupName);

const backup = (await pb.backups.getFullList()).find((item) => item.key === backupName);
if (!backup) throw new Error("PocketBase no confirmó la creación del backup.");

console.log(`Backup creado: ${backup.key} (${backup.size} bytes, ${backup.modified}).`);
console.log("Confirmá que el destino de backups de PocketBase sea un bucket S3 externo al VPS.");
