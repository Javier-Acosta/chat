import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import ts from "typescript";

const require = createRequire(import.meta.url);
function load(path, dependencies = {}) {
  const source = readFileSync(new URL(path, import.meta.url), "utf8");
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true } }).outputText;
  const exports = {};
  vm.runInNewContext(code, { exports, require: (name) => dependencies[name] ?? require(name), Date });
  return exports;
}
const receipts = load("../lib/chat-receipts.ts");
const validation = load("../lib/chat-validation.ts");
const first = "2026-10-16 10:00:00.000Z";
const later = "2026-10-16 10:01:00.000Z";

function harness() {
  const state = {
    members: [{ id: "membership-mesa", userId: "mesa", conversationId: "chat", lastReadAt: "" }, { id: "membership-employee", userId: "employee", conversationId: "chat", lastReadAt: "" }],
    messages: [{ id: "m1", conversationId: "chat", senderId: "mesa", text: "Tenés una visita", created: first }],
  };
  const writes = [];
  const pb = {
    filter: (pattern, values) => ({ pattern, values }),
    collection: (name) => ({
      getFirstListItem: async ({ values }) => {
        const member = state.members.find((m) => m.conversationId === values.conversationId && m.userId === values.userId);
        if (!member) throw new Error("Not found");
        return member;
      },
      getFullList: async ({ filter }) => (name === "messages" ? state.messages : state.members).filter((record) => record.conversationId === filter.values.id),
      getOne: async (id) => state.messages.find((m) => m.id === id) ?? Promise.reject(new Error("Not found")),
      update: async (id, data) => { writes.push({ name, id, data }); return data; },
      delete: async (id) => { writes.push({ name, id, deleted: true }); },
      create: async (data) => ({ ...data, id: "created-message", created: later }),
    }),
  };
  const api = load("../lib/chat-store.ts", {
    "./pocketbase-server": { getAdminPocketBase: async () => pb },
    "./chat-validation": validation,
    "./chat-auth": {},
    "./chat-receipts": receipts,
  });
  return { api, state, writes };
}

test("un mensaje enviado no se considera leído por la lectura del remitente", async () => {
  const { api, state } = harness();
  state.members[0].lastReadAt = later;
  assert.equal((await api.listMessages("chat", "mesa"))[0].read, false);
  state.members[1].lastReadAt = first;
  assert.equal((await api.listMessages("chat", "mesa"))[0].read, true);
});

test("la vista receptora usa su propia lectura y normaliza fechas UTC", async () => {
  const { api, state } = harness();
  state.members[1].lastReadAt = "2026-10-16T10:00:00.000Z";
  assert.equal((await api.listMessages("chat", "employee"))[0].read, true);
  state.messages.push({ ...state.messages[0], id: "m2", created: later });
  assert.equal((await api.listMessages("chat", "employee"))[1].read, false);
});

test("confirmar lectura sólo avanza hasta el aviso mostrado, no hasta la hora actual", async () => {
  const { api, writes } = harness();
  await api.markConversationRead("chat", "employee", "m1");
  assert.equal(writes.length, 1);
  assert.equal(writes[0].id, "membership-employee");
  assert.equal(receipts.messageTime(writes[0].data.lastReadAt), receipts.messageTime(first));
});

test("un cursor viejo no retrocede la lectura y uno repetido no escribe", async () => {
  for (const readAt of [first, later]) {
    const { api, state, writes } = harness();
    state.members[1].lastReadAt = readAt;
    await api.markConversationRead("chat", "employee", "m1");
    assert.equal(writes.length, 0);
  }
});

test("un ajeno no puede listar ni confirmar lectura de otro chat", async () => {
  const { api, writes } = harness();
  await assert.rejects(api.listMessages("chat", "outsider"));
  await assert.rejects(api.markConversationRead("chat", "outsider", "m1"));
  assert.equal(writes.length, 0);
});

test("rechaza mensajes propios, de otro chat y cursores vacíos sin escribir", async () => {
  const { api, state, writes } = harness();
  await assert.rejects(api.markConversationRead("chat", "mesa", "m1"));
  state.messages[0].conversationId = "another-chat";
  await assert.rejects(api.markConversationRead("chat", "employee", "m1"));
  await assert.rejects(api.markConversationRead("chat", "employee", undefined));
  assert.equal(writes.length, 0);
});

test("Ya voy se guarda por la misma ruta de mensajes y comienza como enviado", async () => {
  const { api } = harness();
  const reply = await api.sendChatMessage("chat", "employee", { text: "Ya voy." });
  assert.equal(reply.text, "Ya voy.");
  assert.equal(reply.senderId, "employee");
  assert.equal(reply.read, false);
  await assert.rejects(api.sendChatMessage("chat", "outsider", { text: "Ya voy." }));
});

test("vaciar una conversación elimina sólo sus mensajes y restablece sus recibos", async () => {
  const { api, state, writes } = harness();
  state.messages.push({ id: "other-message", conversationId: "other-chat", senderId: "mesa", text: "No borrar", created: later });
  await api.clearConversationMessages("chat", "mesa");
  const deleted = writes.filter((entry) => entry.name === "messages" && entry.deleted).map((entry) => entry.id);
  assert.deepEqual(deleted, ["m1"]);
  assert.equal(writes.some((entry) => entry.name === "conversations" && entry.id === "chat" && entry.data.lastMessageAt === ""), true);
  assert.equal(writes.filter((entry) => entry.name === "conversation_members" && entry.data.lastReadAt === "").length, 2);
});

test("un participante ajeno no puede vaciar un chat", async () => {
  const { api, writes } = harness();
  await assert.rejects(api.clearConversationMessages("chat", "outsider"));
  assert.equal(writes.length, 0);
});

test("no afirma lecturas con fechas ausentes o inválidas", () => {
  assert.equal(receipts.wasRead(first, ""), false);
  assert.equal(receipts.wasRead(first, "invalid"), false);
  assert.equal(receipts.wasRead(later, first), false);
});
