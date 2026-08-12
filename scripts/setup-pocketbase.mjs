import nextEnv from "@next/env";
import PocketBase from "pocketbase";

const { loadEnvConfig } = nextEnv;

loadEnvConfig(process.cwd());

const url = process.env.NEXT_PUBLIC_POCKETBASE_URL;
const email = process.env.POCKETBASE_ADMIN_EMAIL;
const password = process.env.POCKETBASE_ADMIN_PASSWORD;

if (!url || !email || !password) {
  console.error("Missing PocketBase env vars. Required: NEXT_PUBLIC_POCKETBASE_URL, POCKETBASE_ADMIN_EMAIL, POCKETBASE_ADMIN_PASSWORD");
  process.exit(1);
}

const pb = new PocketBase(url);
pb.autoCancellation(false);

const collections = [
  collection("computers", [
    text("ipAddress", true),
    text("alias", true),
    text("sector", false),
    bool("active", true),
  ], [
    "CREATE UNIQUE INDEX idx_computers_ipAddress ON computers (ipAddress)",
  ]),
  collection("computer_audit_events", [
    text("computerId", true),
    select("action", ["created", "updated", "activated", "deactivated"], true),
    json("changedFields", false),
    json("snapshot", false),
  ]),
  collection("receiver_sessions", [
    text("computerId", true),
    text("ipAddress", true),
    select("kind", ["browser", "windows-notifier"], true),
    date("lastSeen", true),
  ], [
    "CREATE INDEX idx_receiver_sessions_computer ON receiver_sessions (computerId)",
  ]),
  collection("messages", [
    text("computerId", true),
    select("senderSide", ["mesa", "computer"], true),
    text("text", true),
    select("state", ["sent", "received", "read"], true),
  ]),
];

try {
  await pb.collection("_superusers").authWithPassword(email, password);
  await pb.collections.import(collections, false);
  console.log("PocketBase schema ready.");
} catch (error) {
  console.error(error?.message ?? "PocketBase setup failed.");
  if (error?.response) {
    console.error(JSON.stringify(error.response, null, 2));
  }
  process.exit(1);
}

function collection(name, fields, indexes = []) {
  return {
    name,
    type: "base",
    system: false,
    listRule: "",
    viewRule: "",
    createRule: "",
    updateRule: "",
    deleteRule: "",
    fields,
    indexes,
  };
}

function baseField(name, type, required) {
  return {
    name,
    type,
    system: false,
    hidden: false,
    presentable: false,
    required,
  };
}

function text(name, required) {
  return {
    ...baseField(name, "text", required),
    min: 0,
    max: 0,
    pattern: "",
  };
}

function bool(name, required) {
  return baseField(name, "bool", required);
}

function date(name, required) {
  return {
    ...baseField(name, "date", required),
    min: "",
    max: "",
  };
}

function json(name, required) {
  return {
    ...baseField(name, "json", required),
    maxSize: 0,
  };
}

function select(name, values, required) {
  return {
    ...baseField(name, "select", required),
    maxSelect: 1,
    values,
  };
}
