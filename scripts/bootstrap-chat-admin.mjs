import nextEnv from "@next/env";
import PocketBase from "pocketbase";

const { loadEnvConfig } = nextEnv;
loadEnvConfig(process.cwd());
const keys = ["NEXT_PUBLIC_POCKETBASE_URL", "POCKETBASE_ADMIN_EMAIL", "POCKETBASE_ADMIN_PASSWORD", "CHAT_BOOTSTRAP_EMAIL", "CHAT_BOOTSTRAP_PASSWORD", "CHAT_BOOTSTRAP_NAME"];
for (const key of keys) if (!process.env[key]) throw new Error(`Missing ${key}.`);
const pb = new PocketBase(process.env.NEXT_PUBLIC_POCKETBASE_URL);
pb.autoCancellation(false);
await pb.collection("_superusers").authWithPassword(process.env.POCKETBASE_ADMIN_EMAIL, process.env.POCKETBASE_ADMIN_PASSWORD);
const email = process.env.CHAT_BOOTSTRAP_EMAIL.toLowerCase();
try {
  const current = await pb.collection("users").getFirstListItem(pb.filter("email = {:email}", { email }));
  await pb.collection("users").update(current.id, { active: true, admin: true, name: process.env.CHAT_BOOTSTRAP_NAME });
  console.log("Chat administrator updated.");
} catch {
  await pb.collection("users").create({ email, password: process.env.CHAT_BOOTSTRAP_PASSWORD, passwordConfirm: process.env.CHAT_BOOTSTRAP_PASSWORD, name: process.env.CHAT_BOOTSTRAP_NAME, active: true, admin: true, verified: true });
  console.log("Chat administrator created.");
}
