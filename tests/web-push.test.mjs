import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { createRequire } from "node:module";
import ts from "typescript";

const require = createRequire(import.meta.url);
const code = ts.transpileModule(readFileSync(new URL("../lib/web-push.ts", import.meta.url), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true } }).outputText;

function harness() {
  const calls = [];
  const state = { records: [], members: [], active: true, failure: null };
  const pb = {
    filter: (filter, values) => ({ filter, values }),
    collection: (name) => ({
      getFullList: async (options) => { calls.push({ name, options }); return name === "conversation_members" ? state.members : state.records; },
      getOne: async () => ({ id: "employee", active: state.active }),
      create: async (data) => calls.push({ create: data }),
      update: async (id, data) => calls.push({ update: id, data }),
      delete: async (id) => calls.push({ deleted: id }),
    }),
  };
  const exports = {};
  vm.runInNewContext(code, {
    exports,
    require: (name) => name === "server-only" ? {} : name === "./pocketbase-server" ? { getAdminPocketBase: async () => pb } : name === "web-push" ? { sendNotification: async (subscription, payload) => { calls.push({ sent: subscription, payload }); if (state.failure) throw state.failure; } } : require(name),
    process: { env: { VAPID_PUBLIC_KEY: "public", VAPID_PRIVATE_KEY: "private", VAPID_SUBJECT: "https://chat.catamarca.io" } },
    URL, console: { error() {} },
  });
  return { api: exports, calls, state };
}

const subscription = { endpoint: "https://fcm.googleapis.com/push/example", keys: { p256dh: "a".repeat(87), auth: "b".repeat(22) } };

test("rechaza destinos arbitrarios y direcciones privadas antes de consultar la base", async () => {
  for (const endpoint of ["http://fcm.googleapis.com/push", "https://127.0.0.1/push", "https://fcm.googleapis.com.attacker.test/push", "https://fcm.googleapis.com:444/push"]) {
    const { api, calls } = harness();
    await assert.rejects(api.savePushSubscription("employee", { ...subscription, endpoint }));
    assert.equal(calls.length, 0);
  }
});

test("guarda la identidad autenticada y elimina sólo suscripciones del usuario actual", async () => {
  const { api, calls } = harness();
  await api.savePushSubscription("employee", subscription);
  assert.equal(calls.find((call) => call.create).create.userId, "employee");
  await api.removePushSubscription("employee", subscription.endpoint);
  assert.equal(calls.at(-1).options.filter.values.userId, "employee");
});

test("envía sólo a destinatarios activos, sin incluir texto privado, y elimina suscripciones vencidas", async () => {
  const { api, calls, state } = harness();
  state.members = [{ userId: "employee" }];
  state.records = [{ id: "expired", subscription }];
  state.failure = { statusCode: 410 };
  await api.notifyConversationMembers("conversation", "mesa");
  assert.equal(calls[0].options.filter.values.senderId, "mesa");
  assert.equal(JSON.parse(calls.find((call) => call.sent).payload).body, "Tenés un mensaje nuevo. Abrí el chat para leerlo.");
  assert.ok(calls.find((call) => call.deleted === "expired"));
  calls.length = 0;
  state.active = false;
  await api.notifyConversationMembers("conversation", "mesa");
  assert.equal(calls.some((call) => call.sent), false);
});
