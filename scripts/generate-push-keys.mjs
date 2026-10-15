import { appendFileSync, existsSync, readFileSync } from "node:fs";
import webpush from "web-push";

// Kept out of logs: the generated private key is written only to the ignored file.
const path = ".env.push.local";
if (existsSync(path) && readFileSync(path, "utf8").includes("VAPID_PRIVATE_KEY=")) throw new Error("Ya existen claves en .env.push.local. Conservalas para mantener las suscripciones.");
const { publicKey, privateKey } = webpush.generateVAPIDKeys();
appendFileSync(path, `\nVAPID_PUBLIC_KEY=${publicKey}\nVAPID_PRIVATE_KEY=${privateKey}\nVAPID_SUBJECT=https://chat.catamarca.io\n`, { mode: 0o600 });
console.log("Claves creadas en .env.push.local. Copiá sus variables al entorno de Dokploy; conservá estas claves entre despliegues.");
