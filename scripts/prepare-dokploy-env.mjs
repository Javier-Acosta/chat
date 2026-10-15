import { readFileSync, writeFileSync, existsSync } from "node:fs";
import nextEnv from "@next/env";

nextEnv.loadEnvConfig(process.cwd());
const target = ".env.dokploy.local";
if (existsSync(target)) throw new Error("Ya existe .env.dokploy.local; revisalo antes de generar otro.");
const keys = Object.fromEntries(readFileSync(".env.push.local", "utf8").split(/\r?\n/).filter((line) => line.includes("=")).map((line) => [line.slice(0, line.indexOf("=")), line.slice(line.indexOf("=") + 1)]));
const values = {
  NEXT_PUBLIC_APP_URL: "https://chat.catamarca.io",
  POCKETBASE_URL: "https://appchat-pocketbase-b2ffd0-187-77-225-53.sslip.io",
  POCKETBASE_ADMIN_EMAIL: process.env.POCKETBASE_ADMIN_EMAIL,
  POCKETBASE_ADMIN_PASSWORD: process.env.POCKETBASE_ADMIN_PASSWORD,
  VAPID_PUBLIC_KEY: keys.VAPID_PUBLIC_KEY,
  VAPID_PRIVATE_KEY: keys.VAPID_PRIVATE_KEY,
  VAPID_SUBJECT: "https://chat.catamarca.io",
};
if (Object.values(values).some((value) => !value)) throw new Error("Faltan credenciales o claves push.");
const dotenvValue = (value) => {
  if (/[\r\n']/.test(value)) throw new Error("Una variable necesita carga manual por sus caracteres especiales.");
  return `'${value}'`;
};
writeFileSync(target, Object.entries(values).map(([key, value]) => `${key}=${dotenvValue(value)}`).join("\n") + "\n", { mode: 0o600 });
console.log("Entorno preparado en .env.dokploy.local (ignorado por Git). Copiá su contenido a Environment de Dokploy.");
